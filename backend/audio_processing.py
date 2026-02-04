"""
Audio Processing Service
Shared utilities for audio transcription and processing.
"""
from typing import Tuple, List, Dict
import logging

logger = logging.getLogger(__name__)

def transcribe_with_timestamps(audio_path: str) -> Tuple[List[Dict], float]:
    """
    Transcribe audio and get word-level timestamps using Whisper.
    
    Args:
        audio_path: Path to the audio file
        
    Returns:
        Tuple of (word_timings, total_duration)
        word_timings is a list of {"word": str, "start": float, "end": float}
    """
    import whisper
    import torch
    
    device = "cuda" if torch.cuda.is_available() else "cpu"
    logger.info(f"Attempting to use device: {device}")
    
    try:
        # Load small model by default
        # Try loading on the preferred device
        try:
            model = whisper.load_model("base", device=device)
        except RuntimeError as e:
            if device == "cuda":
                logger.warning(f"Failed to load Whisper on GPU: {e}. Falling back to CPU.")
                print(f"Failed to load Whisper on GPU: {e}. Falling back to CPU for transcription.")
                device = "cpu"
                model = whisper.load_model("base", device=device)
            else:
                raise e

        logger.info(f"Transcribing using device: {device}")
        result = model.transcribe(audio_path, word_timestamps=True)
        
        words = []
        for seg in result["segments"]:
            for w in seg.get("words", []):
                words.append({
                    "word": w["word"].strip(),
                    "start": w["start"],
                    "end": w["end"]
                })
        
        duration = result["segments"][-1]["end"] if result["segments"] else 0
        return words, duration
        
    except Exception as e:
        logger.error(f"Error transcribing with Whisper: {e}")
        print(f"Error transcribing with Whisper: {e}")
        return [], 0
