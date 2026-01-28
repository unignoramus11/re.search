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
    try:
        import whisper
        
        # Load small model by default as it's faster and accurate enough for clear TTS
        model = whisper.load_model("base")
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
