"""
Reel Generator Service
Generates short-form video reels from arXiv research papers.
Adapted from reference/generate.py - NO character overlay.
"""

import asyncio
import subprocess
import os
import tempfile
import random
from typing import Optional, Tuple, List, Dict
from pathlib import Path

from .arxiv_utils import fetch_arxiv_papers

# -------------------------
# CONFIG
# -------------------------
WIDTH = 1080
HEIGHT = 1920
MAX_SCRIPT_WORDS = 50

# Path to background videos (relative to project root)
BACKGROUND_VIDEOS_DIR = Path("/app/src_full_vids")


def get_random_background_video() -> Optional[str]:
    """Get a random background video from the src_full_vids directory."""
    if not BACKGROUND_VIDEOS_DIR.exists():
        # Try alternate path for local development
        alt_path = Path(__file__).parent.parent / "src_full_vids"
        if alt_path.exists():
            videos = list(alt_path.glob("*.mp4"))
        else:
            return None
    else:
        videos = list(BACKGROUND_VIDEOS_DIR.glob("*.mp4"))
    
    # Filter out hidden files (especially macOS ._ files)
    videos = [v for v in videos if not v.name.startswith(".")]
    
    if not videos:
        return None
    
    return str(random.choice(videos))


# -------------------------
# PAPER TEXT EXTRACTION
# -------------------------
def extract_idea_sections(paper_abstract: str, paper_title: str) -> str:
    """
    Extract core idea sections (abstract + title) for "idea" mode.
    Focuses on: What the paper is about, novelty, insight.
    """
    combined = f"Title: {paper_title}\n\nAbstract: {paper_abstract}"
    return combined[:4000]  # TODO: can't just do this


def extract_result_sections(paper_abstract: str) -> str:
    """
    For result mode, we use the abstract but prompt differently.
    In a full implementation, we would download the PDF and extract results section.
    """
    return paper_abstract[:4000]  # Can't just do this


# -------------------------
# SCRIPT GENERATION (OLLAMA - Local LLM via HTTP API)
# -------------------------
def generate_reel_script(paper_text: str, mode: str = "idea", voice_persona: str = "A generic friendly narrator") -> Optional[str]:
    """
    Generate a 15-second Reel script from paper content using Ollama (local LLM).
    Uses Mistral model as in the reference code, via HTTP API for Docker networking.
    
    Args:
        paper_text: Extracted paper text (abstract/title or results)
        mode: "idea" for core concept, "result" for findings/impact
        voice_persona: Description of the voice tone/personality to match script style.
        
    Returns:
        Short spoken script (~40 words) or None if generation fails
    """
    import requests
    
    # Get Ollama host from environment (default for Docker networking)
    ollama_host = os.environ.get("OLLAMA_HOST", "http://ollama:11434")
    
    # TODO: okay, but can be improved than having these deterministic 
    try:
        base_instruction = f"The narrator is {voice_persona}. Write the script in this specific persona/tone."
        
        if mode == "idea":
            prompt = f"""You're making a viral 15-second Instagram Reel explaining cutting-edge research.

VIBE: Fun, witty, and high-energy. Imagine you're the coolest science communicator on the internet.
{base_instruction}

Rules:
- Start directly with the core concept or a mind-blowing fact.
- DO NOT use emojis.
- DO NOT start with "Okay so", "Alright", "Hey guys", or "Check this out".
- Use a fun, punchy tone matching the persona.
- Include a witty remark or clever analogy if it fits.
- End with a thought-provoking statement or implication.
- ONE core idea only - be specific!
- No jargon, equations, or citations
- Natural spoken language (contractions, casual)
- Max {MAX_SCRIPT_WORDS} words
- Make it GENUINELY interesting, not boring science speak

Paper content:
{paper_text}

Output ONLY the spoken script (no quotes, no stage directions):"""  
        else:  # result mode
            prompt = f"""You're making a viral 15-second Instagram Reel about a surprising research discovery.

VIBE: Pure chaotic energy and fun. "Wait, WHAT?!" levels of shock.
{base_instruction}

Rules:
- Start directly with the shocking finding.
- DO NOT use emojis.
- DO NOT start with "Okay so", "Alright", "Hey guys", or "Check this out".
- Make it sound fun and exciting, matching the persona!
- Lead with the most shocking finding
- Include at least ONE specific number or comparison
- Natural spoken language (casual, excited)
- Max {MAX_SCRIPT_WORDS} words
- If there's a failure or inefficiency exposed, lean into it with humor!

Paper content:
{paper_text}

Output ONLY the spoken script (no quotes, no stage directions):"""
        
        # Use Ollama HTTP API - connects to Ollama running natively on host
        response = requests.post(
            f"{ollama_host}/api/generate",
            json={
                "model": "mistral",
                "prompt": prompt,
                "stream": False
            },
            timeout=300  # 5 minute timeout
        )
        
        if response.status_code != 200:
            print(f"Ollama API error: {response.status_code} - {response.text}")
            return None
        
        result = response.json()
        script = result.get("response", "").strip()
        
        # Clean up any quotes or extra formatting
        script = script.strip('"\'')
        
        # Double check for emojis and remove them if present (simple regex)
        import re
        script = re.sub(r'[^\x00-\x7F]+', '', script)
        
        if not script:
            print(f"Ollama returned empty response")
            return None
            
        return script
        
    except requests.exceptions.ConnectionError:
        print(f"Cannot connect to Ollama at {ollama_host}. Make sure Ollama service is running.")
        return None
    except requests.exceptions.Timeout:
        print("Ollama timed out generating script")
        return None
    except Exception as e:
        print(f"Error generating script with Ollama: {e}")
        return None


# -------------------------
# TEXT TO SPEECH (edge-tts)
# -------------------------
# -------------------------
# VOICE SELECTION
# -------------------------
async def select_dynamic_voice() -> Tuple[str, str]:
    """
    Selects a random English voice and describes its persona.
    Uses SystemRandom to ensure true randomness regardless of global seed state.
    Includes a robust fallback list of known good voices.
    
    Returns:
        Tuple of (voice_shortname, voice_persona_description)
    """
    # Robust fallback list of known good high-quality voices
    FALLBACK_CANDIDATES = [
        "en-US-GuyNeural",
        "en-US-JennyNeural", 
        "en-US-AriaNeural",
        "en-GB-SoniaNeural",
        "en-GB-RyanNeural",
        "en-AU-NatashaNeural",
        "en-CA-LiamNeural",
        "en-US-BrianMultilingualNeural"  # The one the user saw, keeping it in the mix
    ]
    
    # Use SystemRandom to bypass any global random.seed() effects
    secure_random = random.SystemRandom()

    try:
        import edge_tts
        print("🎙️ Listing available voices from edge-tts...")
        voices = await edge_tts.list_voices()
        
        # Filter for ANY English voice
        english_voices = [
            v for v in voices 
            if "en-" in v["ShortName"]
        ]
        
        print(f"🎙️ Found {len(voices)} total voices, {len(english_voices)} English voices")
        
        selected = None
        
        if english_voices:
            # Pick from available dynamic voices
            selected = secure_random.choice(english_voices)
        else:
            print("⚠️ No English voices found! Using fallback list.")
            # If dynamic list fails, pick random from hardcoded fallback (pseudo-randomly if valid)
            # Since we can't check validity easily without list, we just pick one.
            # But wait, if list_voices returned empty, maybe these won't work?
            # Usually list_voices might fail due to network, but generation might still work if cached?
            # Safest is to pick one random shortname from candidates
            shortname = secure_random.choice(FALLBACK_CANDIDATES)
            return shortname, "A fallback narrator"

        shortname = selected["ShortName"]
        gender = selected.get("Gender", "Unknown")
        
        # Extract tags
        tags = selected.get("VoiceTag", {})
        categories = tags.get("ContentCategories", [])
        personalities = tags.get("VoicePersonalities", [])
        
        description_parts = []
        if gender != "Unknown":
            description_parts.append(gender)
        
        if personalities:
            description_parts.append(", ".join(personalities))
        
        if categories:
            # 'General' is boring, skip it if there are other things
            cats = [c for c in categories if c != "General"]
            if cats:
                description_parts.append(f"suited for {', '.join(cats)}")
                
        if not description_parts:
             persona = "A standard narrator"
        else:
             persona = f"A {' '.join(description_parts)} voice"
             
        print(f"🎙️ Selected Voice: {shortname} | Persona: {persona}")
        return shortname, persona
        
    except Exception as e:
        print(f"❌ Error selecting voice: {e}")
        import traceback
        traceback.print_exc()
        
        # Fallback to random choice from candidates on error too
        shortname = secure_random.choice(FALLBACK_CANDIDATES)
        print(f"⚠️ Using fallback voice due to error: {shortname}")
        return shortname, "A standard narrator"


# -------------------------
# TEXT TO SPEECH (edge-tts)
# -------------------------
async def generate_tts_audio(script_text: str, output_path: str, voice_shortname: str) -> bool:
    """
    Generate TTS audio using Microsoft Edge Neural TTS.
    
    Args:
        script_text: The script to convert to speech
        output_path: Path to save the MP3 file
        voice_shortname: The specific voice to use
        
    Returns:
        True if successful, False otherwise
    """
    try:
        import edge_tts
        
        # Use the specific voice selected earlier
        communicate = edge_tts.Communicate(script_text, voice_shortname)
        await communicate.save(output_path)
        return True
        
    except Exception as e:
        print(f"Error generating TTS audio: {e}")
        return False


# -------------------------
# WHISPER: AUDIO → WORD TIMESTAMPS
# -------------------------
# Moved to audio_processing.py to share with podcast service
from .audio_processing import transcribe_with_timestamps


# -------------------------
# ASS SUBTITLE GENERATION
# -------------------------
def ass_time(t: float) -> str:
    """Convert seconds to ASS timestamp format."""
    h = int(t // 3600)
    m = int((t % 3600) // 60)
    s = int(t % 60)
    cs = int((t - int(t)) * 100)
    return f"{h}:{m:02d}:{s:02d}.{cs:02d}"


def write_karaoke_subs(word_timings: List[Dict], output_path: str) -> None:
    """
    Write karaoke-style ASS subtitles with word-by-word highlighting.
    
    Args:
        word_timings: List of word timing dicts
        output_path: Path to save the .ass file
    """
    with open(output_path, "w") as f:
        # Revert to large font (90) but keep lower margin (500) to allow multi-line text at bottom
        # Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, ...
        f.write(f"""[Script Info]
PlayResX: {WIDTH}
PlayResY: {HEIGHT}
ScriptType: v4.00+
WrapStyle: 1

[V4+ Styles]
Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding
Style: Default,Arial Black,90,&H00FFFFFF,&H0000FFFF,&H00000000,&H80000000,-1,0,0,0,100,100,2,0,1,6,3,5,60,60,500,1

[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text
""")
        
        # Group words into larger chunks (6) to fill the frame and rely on wrapping
        chunk_size = 6
        for i in range(0, len(word_timings), chunk_size):
            chunk = word_timings[i:i + chunk_size]
            start_t = ass_time(chunk[0]["start"])
            end_t = ass_time(chunk[-1]["end"])
            
            line_parts = []
            for word_data in chunk:
                duration_cs = int((word_data["end"] - word_data["start"]) * 100)
                line_parts.append(f"{{\\k{duration_cs}}}{word_data['word']}")
            
            full_line = " ".join(line_parts)
            f.write(f"Dialogue: 0,{start_t},{end_t},Default,,0,0,0,,{full_line}\n")


# -------------------------
# VIDEO COMPOSITION (FFmpeg)
# -------------------------
def get_video_duration(video_path: str) -> float:
    """Get the duration of a video file using ffprobe."""
    try:
        cmd = [
            "ffprobe", "-v", "error",
            "-show_entries", "format=duration",
            "-of", "default=noprint_wrappers=1:nokey=1",
            video_path
        ]
        result = subprocess.run(cmd, capture_output=True, text=True, check=True)
        return float(result.stdout.strip())
    except Exception as e:
        print(f"Error getting video duration: {e}")
        return 0


def compose_final_video(
    background_video: str,
    audio_path: str,
    subs_path: str,
    output_path: str,
    duration: float
) -> bool:
    """
    Compose the final reel video using FFmpeg.
    NO character overlay - just background + subtitles + audio.
    
    Selects a random clip from the background video for variety.
    
    Args:
        background_video: Path to background video
        audio_path: Path to narration audio
        subs_path: Path to ASS subtitles
        output_path: Path for output video
        duration: Video duration in seconds (reel length)
        
    Returns:
        True if successful, False otherwise
    """
    try:
        # Get source video duration to pick a random start time
        source_duration = get_video_duration(background_video)
        
        # Calculate random start time (ensure we have enough video left)
        if source_duration > duration + 1:
            max_start = source_duration - duration - 0.5  # Small buffer
            start_time = random.uniform(0, max_start)
        else:
            start_time = 0  # Source video is shorter, will need to loop
        
        print(f"🎬 Using clip from {start_time:.1f}s to {start_time + duration:.1f}s of background video")
        
        # FFmpeg command with random start time
        cmd = [
            "ffmpeg", "-y",
            "-ss", str(start_time),                         # Seek to random start
            "-stream_loop", "-1", "-i", background_video,   # Loop if needed
            "-i", audio_path,                               # Audio
            "-filter_complex",
            f"[0:v]scale={WIDTH}:{HEIGHT}:force_original_aspect_ratio=increase,crop={WIDTH}:{HEIGHT}[bg]; "
            f"[bg]ass={subs_path}[v]",
            "-map", "[v]",
            "-map", "1:a",
            "-t", str(duration),
            "-c:v", "libx264",
            "-pix_fmt", "yuv420p",
            "-preset", "fast",
            output_path
        ]
        
        result = subprocess.run(cmd, capture_output=True, text=True, check=True)
        return True
        
    except subprocess.CalledProcessError as e:
        print(f"FFmpeg error: {e.stderr}")
        return False
    except Exception as e:
        print(f"Error composing video: {e}")
        return False


def generate_thumbnail(video_path: str) -> Optional[str]:
    """
    Generate a thumbnail from the first frame of a video.
    
    Args:
        video_path: Path to the video file
        
    Returns:
        Path to the generated thumbnail, or None if failed
    """
    try:
        # Generate thumbnail path (same directory as video, with .jpg extension)
        thumbnail_path = os.path.splitext(video_path)[0] + "_thumbnail.jpg"
        
        # Use FFmpeg to extract first frame
        cmd = [
            "ffmpeg", "-y",
            "-i", video_path,
            "-vframes", "1",           # Extract only 1 frame
            "-ss", "0",                # Start from the beginning
            "-q:v", "2",               # High quality JPEG
            thumbnail_path
        ]
        
        result = subprocess.run(cmd, capture_output=True, text=True, check=True)
        
        if os.path.exists(thumbnail_path):
            print(f"🖼️ Thumbnail generated: {thumbnail_path}")
            return thumbnail_path
        else:
            print("❌ Thumbnail file was not created")
            return None
        
    except subprocess.CalledProcessError as e:
        print(f"FFmpeg thumbnail error: {e.stderr}")
        return None
    except Exception as e:
        print(f"Error generating thumbnail: {e}")
        return None


# -------------------------
# MAIN ORCHESTRATION
# -------------------------
async def generate_reel_from_arxiv(
    arxiv_id: str,
    mode: str = "idea",
    output_dir: str = "/app/generated_reels"
) -> Tuple[bool, Optional[str], Optional[str], Optional[float]]:
    """
    Full pipeline: arXiv paper → video reel.
    
    Args:
        arxiv_id: arXiv paper ID (e.g., '2301.12345')
        mode: "idea" or "result"
        output_dir: Directory to save generated files
        
    Returns:
        Tuple of (success, video_path, script, duration)
    """
    import functools
    
    async def run_sync(func, *args, **kwargs):
        """Run a synchronous function in a separate thread."""
        loop = asyncio.get_running_loop()
        return await loop.run_in_executor(None, functools.partial(func, *args, **kwargs))

    # Ensure output directory exists
    os.makedirs(output_dir, exist_ok=True)
    
    # Create temp directory for intermediate files
    with tempfile.TemporaryDirectory() as temp_dir:
        try:
            # 0. Select Voice FIRST to inform script generation
            print("🎙️ Selecting voice and persona...")
            voice_shortname, voice_persona = await select_dynamic_voice()
            
            # 1. Fetch paper from arXiv
            print(f"📄 Fetching paper {arxiv_id} from arXiv...")
            # Run blocking fetch in executor
            papers = await run_sync(fetch_arxiv_papers, f"id:{arxiv_id}", max_results=1)
            
            if not papers:
                return False, None, None, None
            
            paper = papers[0]
            
            # 2. Extract relevant text based on mode
            print(f"🧠 Extracting {mode} sections...")
            if mode == "idea":
                paper_text = extract_idea_sections(paper["abstract"], paper["title"])
            else:
                paper_text = extract_result_sections(paper["abstract"])
            
            # 3. Generate script using Gemini
            print(f"✍️ Generating reel script for persona: {voice_persona}...")
            # Run blocking LLM generation in executor
            script = await run_sync(generate_reel_script, paper_text, mode, voice_persona)
            
            if not script:
                return False, None, None, None
            
            print(f"Script: {script}")
            
            # 4. Generate TTS audio
            print("🔊 Generating TTS audio...")
            audio_path = os.path.join(temp_dir, "voice.mp3")
            # This is already async, so we await it directly. Pass Selected Voice.
            tts_success = await generate_tts_audio(script, audio_path, voice_shortname)
            
            if not tts_success:
                return False, None, script, None
            
            # 5. Transcribe with Whisper for word timestamps
            print("📝 Transcribing for caption alignment...")
            # Run blocking Whisper transcription in executor
            result_tuple = await run_sync(transcribe_with_timestamps, audio_path)
            word_timings, duration = result_tuple
            
            if not word_timings:
                return False, None, script, None
            
            # 6. Generate ASS subtitles
            print("🎬 Generating subtitles...")
            subs_path = os.path.join(temp_dir, "subs.ass")
            # Write subtitles (fast, but safe to wrap)
            await run_sync(write_karaoke_subs, word_timings, subs_path)
            
            # 7. Get background video
            background_video = get_random_background_video()
            if not background_video:
                print("❌ No background videos found!")
                return False, None, script, duration
            
            # 8. Compose final video
            print("🎥 Composing final video...")
            output_filename = f"reel_{arxiv_id.replace('/', '_')}_{mode}.mp4"
            output_path = os.path.join(output_dir, output_filename)
            
            # Run blocking FFmpeg in executor
            compose_success = await run_sync(
                compose_final_video,
                background_video,
                audio_path,
                subs_path,
                output_path,
                duration
            )
            
            if not compose_success:
                return False, None, script, duration
            
            print(f"✅ Reel generated: {output_path}")
            return True, output_path, script, duration
            
        except Exception as e:
            print(f"Error in reel generation pipeline: {e}")
            import traceback
            traceback.print_exc()
            return False, None, None, None


def generate_reel_sync(
    arxiv_id: str,
    mode: str = "idea",
    output_dir: str = "/app/generated_reels"
) -> Tuple[bool, Optional[str], Optional[str], Optional[float]]:
    """Synchronous wrapper for generate_reel_from_arxiv."""
    return asyncio.run(generate_reel_from_arxiv(arxiv_id, mode, output_dir))
