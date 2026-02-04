"""
Audio Processing Service
Shared utilities for audio transcription and processing.
"""
from typing import Tuple, List, Dict, Optional
import logging
import os

logger = logging.getLogger(__name__)

# Module-level cache for Whisper model to avoid reloading
_whisper_model_cache = {}


def get_available_gpu_memory() -> int:
    """
    Get available GPU memory in bytes.
    Returns 0 if GPU is not available.
    """
    try:
        import torch
        if not torch.cuda.is_available():
            return 0

        # Get free memory in bytes
        free_memory = torch.cuda.mem_get_info()[0]
        return free_memory
    except Exception as e:
        logger.warning(f"Could not check GPU memory: {e}")
        return 0


def should_use_gpu() -> bool:
    """
    Determine if we should attempt GPU usage based on available memory.
    Requires at least 1GB free for safety.
    """
    try:
        import torch
        if not torch.cuda.is_available():
            return False

        free_memory = get_available_gpu_memory()
        min_required = 1 * 1024 * 1024 * 1024  # 1GB in bytes

        if free_memory < min_required:
            logger.warning(
                f"Insufficient GPU memory ({free_memory / (1024**3):.2f}GB free). "
                f"Need at least {min_required / (1024**3):.2f}GB. Using CPU for audio processing."
            )
            return False

        return True
    except Exception as e:
        logger.warning(f"Error checking GPU availability: {e}")
        return False


def load_whisper_model(device: Optional[str] = None) -> Tuple:
    """
    Load Whisper model with smart device selection.
    Caches the model to avoid reloading.

    Returns:
        Tuple of (model, device_used)
    """
    import whisper
    import torch

    cache_key = f"whisper_model_{device}"

    # Return cached model if available
    if cache_key in _whisper_model_cache:
        return _whisper_model_cache[cache_key]

    # Determine best device
    if device is None:
        # Auto-detect: prefer GPU only if we have enough memory
        if should_use_gpu():
            device = "cuda"
        else:
            device = "cpu"

    logger.info(f"Loading Whisper model on {device}...")

    try:
        # Try loading on requested device
        if device == "cuda":
            try:
                model = whisper.load_model("base", device=device)
                logger.info(f"Successfully loaded Whisper on {device}")
            except RuntimeError as e:
                if "cuda" in str(e).lower() or "out of memory" in str(e).lower():
                    logger.warning(
                        f"Failed to load Whisper on GPU: {e}. "
                        "Falling back to CPU."
                    )
                    device = "cpu"
                    model = whisper.load_model("base", device=device)
                else:
                    raise
        else:
            model = whisper.load_model("base", device=device)

        # Cache the model
        _whisper_model_cache[cache_key] = (model, device)
        return model, device

    except Exception as e:
        logger.error(f"Failed to load Whisper model: {e}")
        raise


def transcribe_with_timestamps(audio_path: str) -> Tuple[List[Dict], float]:
    """
    Transcribe audio and get word-level timestamps using Whisper.
    
    Args:
        audio_path: Path to the audio file
        
    Returns:
        Tuple of (word_timings, total_duration)
        word_timings is a list of {"word": str, "start": float, "end": float}
    """
    try:
        import torch
        import whisper
        import numpy as np
        model, device_used = load_whisper_model()

        if not os.path.exists(audio_path):
            logger.error(f"Audio file not found at: {audio_path}")
            print(f"ERROR: Audio file not found at: {audio_path}")
            return [], 0

        # Load audio using whisper's utility (resamples to 16kHz)
        audio = whisper.load_audio(audio_path)
        
        # Check for short audio and pad if necessary
        # Whisper requires audio to be somewhat substantial to avoid tensor shape issues
        SAMPLE_RATE = 16000
        MIN_DURATION_SEC = 1.0
        min_samples = int(MIN_DURATION_SEC * SAMPLE_RATE)
        
        if len(audio) < min_samples:
            current_duration = len(audio) / SAMPLE_RATE
            logger.warning(f"Audio too short ({current_duration:.3f}s). Padding to {MIN_DURATION_SEC}s to prevent Whipser errors.")
            print(f"WARNING: Audio too short ({current_duration:.3f}s). Padding to {MIN_DURATION_SEC}s.")
            
            # Pad with zeros (silence)
            padding = min_samples - len(audio)
            audio = np.pad(audio, (0, padding), mode='constant')

        logger.info(f"Transcribing audio using device: {device_used}")
        print(f"Transcribing audio from {audio_path} using device: {device_used}")
        
        # Pass the audio array directly to transcribe
        try:
            result = model.transcribe(audio, word_timestamps=True)
        except Exception as e:
            logger.warning(f"Whisper transcription with word_timestamps=True failed: {e}. Retrying without word timestamps.")
            print(f"WARNING: Whisper word_timestamps failed: {e}. Retrying without word timestamps.")
            try:
                result = model.transcribe(audio, word_timestamps=False)
            except Exception as e2:
                logger.error(f"Whisper transcription failed completely: {e2}")
                return [], 0

        if result is None:
            logger.error("Whisper transcribe returned None. This indicates a model failure or invalid input.")
            print("ERROR: Whisper transcribe returned None. Model failure or invalid input.")
            return [], 0
            
        logger.debug(f"Whisper result keys: {result.keys() if result else 'None'}")

        words = []
        # Ensure segments key exists and is not None
        if "segments" not in result or result["segments"] is None:
             logger.warning("Whisper result has no 'segments' or it is None")
             print(f"WARNING: Whisper result has no 'segments' or it is None. Keys: {list(result.keys())}")
             # Return just the duration even if no text
             duration = len(audio) / SAMPLE_RATE
             return [], duration

        for seg in result["segments"]:
            # If word timestamps were successful
            if "words" in seg:
                for w in seg.get("words", []):
                    words.append({
                        "word": w["word"].strip(),
                        "start": w["start"],
                        "end": w["end"]
                    })
            else:
                # Fallback: Approximate word timings from segment timing
                segment_text = seg.get("text", "").strip()
                if not segment_text:
                    continue
                    
                segment_words = segment_text.split()
                if not segment_words:
                    continue
                    
                seg_start = seg.get("start", 0)
                seg_end = seg.get("end", 0)
                duration_per_word = (seg_end - seg_start) / len(segment_words)
                
                for i, word in enumerate(segment_words):
                    words.append({
                        "word": word,
                        "start": seg_start + (i * duration_per_word),
                        "end": seg_start + ((i + 1) * duration_per_word)
                    })

        duration = result["segments"][-1]["end"] if result["segments"] else (len(audio) / SAMPLE_RATE)

        # Clear GPU cache if using CUDA to free memory for other operations
        if device_used == "cuda":
            try:
                torch.cuda.empty_cache()
                logger.debug("Cleared CUDA cache after transcription")
            except Exception as e:
                logger.debug(f"Could not clear CUDA cache: {e}")

        return words, duration

    except Exception as e:
        logger.error(f"Error transcribing with Whisper: {e}", exc_info=True)
        return [], 0
