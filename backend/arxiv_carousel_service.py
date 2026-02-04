"""
ArXiv Carousel Service
Integrated carousel generation from arXiv papers.
Combines:
1. Paper extraction and LLM-based slide generation (carousel.json)
2. PDF rendering with text overlay (slide images)
"""

import arxiv
import fitz  # PyMuPDF
import subprocess
import re
import json
import os
import io
import base64
from typing import Dict, List, Optional
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont
import logging

logger = logging.getLogger(__name__)

# =========================
# CONFIG
# =========================
MAX_PAPER_CHARS = 3000
LLM_MODEL = "mistral"  # or your preferred ollama model

# Image rendering config
OUTPUT_W = 1080
OUTPUT_H = 1080
ZOOM_ENABLED = False
ZOOM_CROP_TOP = 0.0
ZOOM_CROP_BOTTOM = 0.35
ZOOM_SCALE = 1.5
FADE_START = 0.15
FADE_END = 1.00
BLACK_START = 1.00
TEXT_TOP = 0.60
TEXT_BOTTOM = 1.00

FONT_PATH = "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf"
MAX_FONT_SIZE = 50
MIN_FONT_SIZE = 10
SIDE_MARGIN = 100
LINE_SPACING = 12

# Output directories
OUTPUT_BASE_DIR = "output/carousel"


# =========================
# UTILS
# =========================
def clean_text(text: str) -> str:
    """Remove excess whitespace from text"""
    return re.sub(r"\s+", " ", text).strip()


def run_llm(prompt: str) -> str:
    """
    Run prompt through local Ollama LLM via HTTP API.
    Matches implementation in reel_generator_service.py.
    """
    import requests

    # Get Ollama host from environment (default to localhost for local dev if not in docker)
    # The internal docker networking uses "http://ollama:11434"
    # But if running locally on host, it might be "http://localhost:11434"
    # We'll try env first, then localhost.
    ollama_host = os.environ.get("OLLAMA_HOST", "http://localhost:11434")

    # Check if we are in docker (simple heuristic)
    if os.path.exists("/.dockerenv") and not os.environ.get("OLLAMA_HOST"):
        ollama_host = "http://ollama:11434"

    try:
        response = requests.post(
            f"{ollama_host}/api/generate",
            json={"model": LLM_MODEL, "prompt": prompt, "stream": False},
            timeout=300,  # 5 minute timeout
        )

        if response.status_code == 200:
            result = response.json()
            return result.get("response", "").strip()
        else:
            logger.warning(
                f"Ollama API error: {response.status_code} - {response.text}"
            )

    except Exception as e:
        logger.warning(f"Ollama connection error: {e}. Using fallback.")

    # Fallback: return placeholder
    return f"[Generated content from LLM - model unavailable]"


def clean_line(text: str) -> str:
    """Remove junk characters but keep case"""
    text = re.sub(r"[^\w\s]", "", text)
    return re.sub(r"\s+", " ", text).strip()


def force_two_lines(words: List[str], split_at: int) -> str:
    """Deterministic 2-line split at given word index"""
    return " ".join(words[:split_at]) + "\n" + " ".join(words[split_at:])


# =========================
# PAPER EXTRACTION
# =========================
def download_and_extract(arxiv_url: str) -> tuple:
    """
    Download paper from arXiv URL and extract text from first 5 pages.
    Returns: (extracted_text, paper_object)
    """
    try:
        arxiv_id = arxiv_url.split("/")[-1]
        search = arxiv.Search(id_list=[arxiv_id])
        client = arxiv.Client()
        paper = next(client.results(search))

        logger.info(f"Downloading paper: {paper.title}")
        pdf_path = paper.download_pdf()
        doc = fitz.open(pdf_path)

        text = ""
        for page in doc[:5]:
            text += page.get_text()

        doc.close()
        return clean_text(text), paper
    except Exception as e:
        logger.error(f"Error downloading paper: {e}")
        raise


# =========================
# SLIDE CONTENT GENERATORS
# =========================
def slide_hook(text: str) -> str:
    """Generate hook slide (big headline)"""
    prompt = f"""
SYSTEM:
You write poster-style headlines for research ideas.
You never explain or persuade.
You only name concepts.

USER:
Create a BIG POSTER HEADLINE for an Instagram carousel.

STRICT FORMAT RULES:
- ONLY noun phrases
- NO verbs
- NO full sentences
- MAX 8 words total
- Describe a core problem, phenomenon, or concept
- No claims, no conclusions

FORBIDDEN WORDS:
reveals, shows, study, paper, method, approach, framework

STYLE:
- Academic but punchy
- Think: conference poster title

PAPER:
{text}

OUTPUT:
Words separated by spaces only.

"""
    raw = run_llm(prompt)
    raw = re.sub(r"[^\w\s]", "", raw).upper()
    words = raw.split()[:8]

    split = len(words) // 2 if len(words) > 0 else 1
    return force_two_lines(words, max(1, split))


def slide_result(text: str) -> str:
    """Generate result slide"""
    prompt = f"""
SYSTEM:
You summarize results conservatively.
You state outcomes, not methods.

USER:
Write a RESULT caption for an Instagram carousel.

RULES:
- MAX 14 words
- 1 or 2 short lines
- Normal English (sentence case)
- Must include a number, ratio, or strong comparison
- No hype, no emojis, no markdown

FOCUS:
- What improved, failed, or differed
- Do NOT explain how

PAPER:
{text}

OUTPUT:
Plain text only.

"""
    return clean_line(run_llm(prompt))


def slide_problem(text: str) -> str:
    """Generate problem slide"""
    prompt = f"""
SYSTEM:
You describe research problems.
You focus on failure, inefficiency, or waste.

USER:
Write the PROBLEM behind this paper.

RULES:
- MAX 16 words
- 1 or 2 lines
- Normal English
- Frame as inefficiency, limitation, or systemic failure
- No solutions, no results

FOCUS:
- What existing systems do poorly
- What is costly, unreliable, or incorrect

PAPER:
{text}

OUTPUT:
Plain text only.
"""
    return clean_line(run_llm(prompt))


def slide_insight(text: str) -> str:
    """Generate insight slide"""
    prompt = f"""
SYSTEM:
You state insights, not implementations.
You focus on realizations, not techniques.

USER:
Write the CORE INSIGHT of the paper.

RULES:
- MAX 14 words
- 1 or 2 lines
- Normal English
- No methods, architectures, or algorithms
- No numbers unless essential

FOCUS:
- A reframing or key observation
- What was misunderstood before

PAPER:
{text}

OUTPUT:
Plain text only.

"""
    return clean_line(run_llm(prompt))


def slide_impact(text: str) -> str:
    """Generate impact slide"""
    prompt = f"""
SYSTEM:
You describe impact and implications.
You think forward.

USER:
Write WHY THIS MATTERS.

RULES:
- MAX 14 words
- 1 or 2 lines
- Normal English
- Future-facing or consequence-oriented
- No marketing language

FOCUS:
- What this enables, prevents, or changes
- Who or what benefits long-term

PAPER:
{text}

OUTPUT:
Plain text only.

"""
    return clean_line(run_llm(prompt))


def slide_caption(text: str) -> str:
    """Generate a caption for the post body"""
    prompt = f"""
Write a concise and professional caption for an official social media post about the following research paper.

GUIDELINES:

* Maximum 3-5 sentences
* The first sentence must serve as a clear, informative hook
* Briefly describe what the study investigates and its main finding
* Tone should be formal, neutral, and accessible to a general academic audience
* Do not use emojis or hashtags
* Output ONLY the caption text - do not include labels like "Title:" or "Caption:" in your response

Paper:
{text}
"""
    response = run_llm(prompt).strip().strip('"')

    # Clean up any "Title:" or "Caption:" prefixes that might be in the response
    # Remove "Title: ..." and "Caption: " patterns
    response = re.sub(r'^Title:.*?(?=Caption:|$)', '',
                      response, flags=re.DOTALL | re.IGNORECASE)
    response = re.sub(r'^Caption:\s*', '', response, flags=re.IGNORECASE)

    return response.strip()


# =========================
# CAROUSEL GENERATION
# =========================
def generate_carousel_json(paper_text: str, paper) -> Dict:
    """
    Generate carousel.json structure with all slide content.

    Returns:
        {
            "slides": [
                {"type": "hook", "text": "...", "image_url": "..."},
                {"type": "result", "text": "...", "image_url": "..."},
                ...
            ],
            "metadata": {
                "arxiv_id": "...",
                "title": "...",
                "authors": "...",
                ...
            }
        }
    """
    logger.info("Generating carousel slides...")

    paper_text = paper_text[:MAX_PAPER_CHARS]

    slides = [
        {"type": "hook", "text": slide_hook(paper_text)},
        {"type": "result", "text": slide_result(paper_text)},
        {"type": "problem", "text": slide_problem(paper_text)},
        {"type": "insight", "text": slide_insight(paper_text)},
        {"type": "impact", "text": slide_impact(paper_text)},
        {"type": "credit", "text": f"{paper.title}\n{paper.primary_category}"},
    ]

    return {
        "slides": slides,
        "metadata": {
            "arxiv_id": paper.entry_id.split("/abs/")[-1],
            "title": paper.title,
            "authors": ", ".join(author.name for author in paper.authors),
            "published": paper.published.isoformat(),
            "url": paper.entry_id,
            "caption": slide_caption(paper_text),
        },
    }


# =========================
# IMAGE RENDERING
# =========================
def wrap_text(text: str, font, max_width: int) -> List[str]:
    """Wrap text to fit within max_width"""
    words = text.split()
    lines, current = [], ""
    for w in words:
        test = current + w + " "
        if font.getlength(test) <= max_width:
            current = test
        else:
            lines.append(current.strip())
            current = w + " "
    if current:
        lines.append(current.strip())
    return lines


def fit_text_block(
    text: str, max_width: int, max_height: int, max_font_size: int = MAX_FONT_SIZE
) -> tuple:
    """Find optimal font size for text block"""
    if not os.path.exists(FONT_PATH):
        logger.warning(f"Font not found: {FONT_PATH}. Using default.")
        font = ImageFont.load_default()
        return font, text.split("\n")

    for size in range(max_font_size, MIN_FONT_SIZE, -2):
        try:
            font = ImageFont.truetype(FONT_PATH, size)
            lines = []
            for para in text.split("\n"):
                lines.extend(wrap_text(para, font, max_width))

            height = sum(font.getbbox(l)[3]
                         for l in lines) + LINE_SPACING * len(lines)
            if height <= max_height:
                return font, lines
        except Exception as e:
            logger.warning(f"Font size {size} error: {e}")
            continue

    font = ImageFont.load_default()
    return font, text.split("\n")


# Cache for palettes loaded from file
_palettes_cache = None


def load_palettes_from_file() -> list:
    """
    Load color palettes from constants/palettes.txt file.
    Each line contains comma-separated hex colors (e.g., #4C3A51, #774360, #B25068, #E7AB79)
    Returns a list of palettes, where each palette is a list of RGB tuples.
    """
    global _palettes_cache

    if _palettes_cache is not None:
        return _palettes_cache

    palettes = []
    palette_paths = [
        "/app/constants/palettes.txt",  # Docker path
        Path(__file__).parent.parent / "constants" /
        "palettes.txt",  # Local dev path
        "constants/palettes.txt",  # Relative path fallback
    ]

    palette_file = None
    for path in palette_paths:
        if os.path.exists(path):
            palette_file = path
            break

    if palette_file:
        try:
            with open(palette_file, "r") as f:
                for line in f:
                    line = line.strip()
                    if not line or line.startswith("#") and "," not in line:
                        continue  # Skip empty lines or comments

                    # Parse hex colors
                    colors = []
                    for hex_color in line.split(","):
                        hex_color = hex_color.strip()
                        if hex_color.startswith("#"):
                            hex_color = hex_color[1:]
                        if len(hex_color) == 6:
                            try:
                                r = int(hex_color[0:2], 16)
                                g = int(hex_color[2:4], 16)
                                b = int(hex_color[4:6], 16)
                                colors.append((r, g, b))
                            except ValueError:
                                continue

                    if len(colors) >= 3:  # Need at least 3 colors (start, end, accent)
                        palettes.append(colors)

            logger.info(f"Loaded {len(palettes)} palettes from {palette_file}")
        except Exception as e:
            logger.warning(f"Error loading palettes: {e}")

    if not palettes:
        # Fallback to default palettes
        palettes = [
            [(76, 58, 81), (119, 67, 96), (178, 80, 104), (231, 171, 121)],
            [(84, 8, 99), (146, 72, 122), (228, 155, 166), (255, 211, 213)],
        ]
        logger.info("Using fallback default palettes")

    _palettes_cache = palettes
    return palettes


def generate_gradient_background(
    width: int,
    height: int,
    slide_type: str = "result",
    palette_index: int = None,
    slide_color_index: int = 0,
) -> Image.Image:
    """
    Generate a colorful gradient background for content slides.
    Uses color palettes loaded from constants/palettes.txt file.

    Args:
        width: Image width
        height: Image height
        slide_type: Type of slide (used for consistent random seed for patterns)
        palette_index: Which palette to use from the palettes file
        slide_color_index: Which color from the palette to use as the base color for this slide (0-4)
    """
    import random

    palettes = load_palettes_from_file()

    # Select palette based on palette_index or slide_type hash
    if palette_index is not None:
        idx = palette_index % len(palettes)
    else:
        idx = hash(slide_type) % len(palettes)

    palette = palettes[idx]

    # Get the base color for this slide (each slide gets a different color from the palette)
    # Ensure slide_color_index is within bounds
    color_idx = slide_color_index % len(palette)
    base_color = palette[color_idx]

    # Create a slightly lighter version for gradient end
    lighter_color = tuple(min(255, int(c * 1.2)) for c in base_color)

    # Use next color in palette as accent (or wrap around)
    accent_idx = (color_idx + 1) % len(palette)
    accent_color = palette[accent_idx]

    # Create image with gradient from base color to lighter version
    img = Image.new("RGB", (width, height))
    draw = ImageDraw.Draw(img)

    # Create diagonal gradient for more dynamic look
    for y in range(height):
        for x in range(width):
            ratio = (x + y) / (width + height)
            r = int(base_color[0] * (1 - ratio) + lighter_color[0] * ratio)
            g = int(base_color[1] * (1 - ratio) + lighter_color[1] * ratio)
            b = int(base_color[2] * (1 - ratio) + lighter_color[2] * ratio)
            draw.point((x, y), fill=(r, g, b))

    # Add geometric pattern overlay
    overlay = Image.new("RGBA", (width, height), (255, 255, 255, 0))
    overlay_draw = ImageDraw.Draw(overlay)

    # Add subtle decorative circles
    # Use local Random instance to avoid polluting global state
    rnd = random.Random(hash(slide_type) % 1000)

    for _ in range(8):
        x = rnd.randint(-100, width + 100)
        y = rnd.randint(-100, height + 100)
        size = rnd.randint(100, 350)
        opacity = rnd.randint(8, 20)
        overlay_draw.ellipse(
            [x - size, y - size, x + size, y + size], fill=(*accent_color, opacity)
        )

    # Add diagonal accent lines
    for i in range(0, width + height, 150):
        overlay_draw.line([(i, 0), (0, i)], fill=(*accent_color, 12), width=3)

    img = Image.alpha_composite(img.convert("RGBA"), overlay).convert("RGB")

    return img


def download_and_render_first_page(arxiv_url: str) -> Image.Image:
    """
    Download paper from arXiv and render first page as image.
    """
    arxiv_id = arxiv_url.split("/")[-1]
    client = arxiv.Client()
    paper = next(client.results(arxiv.Search(id_list=[arxiv_id])))

    logger.info(f"Rendering PDF: {paper.title}")

    pdf_path = paper.download_pdf()
    doc = fitz.open(pdf_path)

    page = doc[0]
    pix = page.get_pixmap(dpi=300)
    img = Image.frombytes("RGB", (pix.width, pix.height), pix.samples)

    doc.close()
    return img


def generate_slide_image(
    paper_img: Image.Image,
    headline: str,
    slide_type: str = "hook",
    palette_index: int = None,
    slide_color_index: int = 0,
) -> Image.Image:
    """
    Render a single slide.
    - Hook (Title): PDF background, gradient overlay, text at bottom (auto-adjusts).
    - Other: Colorful gradient background, white text, centered.

    Args:
        paper_img: The paper's first page image for title slides
        headline: Text to display on the slide
        slide_type: Type of slide (hook, result, problem, etc.)
        palette_index: Index of palette to use from palettes file (for consistent colors across a post)
        slide_color_index: Index of which color from the palette to use for this slide (0-4)
    """

    # --- STYLE 1: CONTENT SLIDES (Colorful Gradient Background) ---
    if slide_type != "hook":
        # Generate colorful gradient background using the specified palette and color index
        img = generate_gradient_background(
            OUTPUT_W,
            OUTPUT_H,
            slide_type,
            palette_index=palette_index,
            slide_color_index=slide_color_index,
        )
        draw = ImageDraw.Draw(img)

        # Add a semi-transparent dark overlay for text readability
        overlay = Image.new("RGBA", (OUTPUT_W, OUTPUT_H), (0, 0, 0, 80))
        img = Image.alpha_composite(
            img.convert("RGBA"), overlay).convert("RGB")
        draw = ImageDraw.Draw(img)

        # Determine max width for text
        max_text_width = OUTPUT_W - (2 * SIDE_MARGIN)
        max_text_height = OUTPUT_H - (2 * SIDE_MARGIN)

        # Fit text block
        font, lines = fit_text_block(headline, max_text_width, max_text_height)

        # Calculate total height to center vertically
        total_h = sum(font.getbbox(l)[3]
                      for l in lines) + LINE_SPACING * len(lines)
        y = (OUTPUT_H - total_h) // 2

        for line in lines:
            try:
                w_text = font.getlength(line)
            except:
                w_text = 0

            x_pos = (OUTPUT_W - w_text) // 2 if w_text > 0 else 50

            # Draw text shadow for depth
            draw.text((x_pos + 3, y + 3), line, font=font, fill=(0, 0, 0, 150))
            # Draw main text
            draw.text((x_pos, y), line, font=font, fill="white")

            try:
                y += font.getbbox(line)[3] + LINE_SPACING
            except:
                y += 30 + LINE_SPACING

        return img

    # --- STYLE 2: TITLE SLIDE (Paper Background) ---

    # Zoom into title area if enabled
    if ZOOM_ENABLED:
        w, h = paper_img.size
        crop_top = int(h * ZOOM_CROP_TOP)
        crop_bottom = int(h * ZOOM_CROP_BOTTOM)
        paper_img = paper_img.crop((0, crop_top, w, crop_bottom))
        new_w = int(paper_img.width * ZOOM_SCALE)
        new_h = int(paper_img.height * ZOOM_SCALE)
        paper_img = paper_img.resize((new_w, new_h), Image.LANCZOS)

    # Resize to Instagram width
    w, h = paper_img.size
    scale = OUTPUT_W / w
    resized = paper_img.resize((OUTPUT_W, int(h * scale)), Image.LANCZOS)

    # Crop or pad to target height
    if resized.height < OUTPUT_H:
        canvas = Image.new("RGB", (OUTPUT_W, OUTPUT_H), "white")
        canvas.paste(resized, (0, 0))
        resized = canvas
    else:
        resized = resized.crop((0, 0, OUTPUT_W, OUTPUT_H))

    # Create gradient mask
    mask = Image.new("L", (OUTPUT_W, OUTPUT_H), 0)
    draw = ImageDraw.Draw(mask)

    fade_y0 = int(OUTPUT_H * FADE_START)
    fade_y1 = int(OUTPUT_H * FADE_END)
    black_y = int(OUTPUT_H * BLACK_START)

    for y in range(fade_y0, fade_y1):
        t = (y - fade_y0) / (fade_y1 - fade_y0)
        alpha = int(255 * (t**1.5))
        draw.line((0, y, OUTPUT_W, y), fill=alpha)

    draw.rectangle((0, black_y, OUTPUT_W, OUTPUT_H), fill=255)

    # Composite with black background
    black_bg = Image.new("RGB", (OUTPUT_W, OUTPUT_H), "black")
    final = Image.composite(black_bg, resized, mask)

    # Text layout
    text_region_top = int(OUTPUT_H * TEXT_TOP)
    text_region_height = int(OUTPUT_H * (TEXT_BOTTOM - TEXT_TOP)) - 80

    # Use larger max font size specifically for the title slide
    max_fs = 75 if slide_type == "hook" else MAX_FONT_SIZE

    font, lines = fit_text_block(
        headline.upper(),
        OUTPUT_W - 2 * SIDE_MARGIN,
        text_region_height,
        max_font_size=max_fs,
    )

    draw = ImageDraw.Draw(final)
    total_h = sum(font.getbbox(l)[3]
                  for l in lines) + LINE_SPACING * len(lines)
    y = text_region_top + (text_region_height - total_h) // 2

    for line in lines:
        try:
            w_text = font.getlength(line)
        except:
            w_text = 0

        draw.text(
            ((OUTPUT_W - w_text) // 2 if w_text > 0 else 50, y),
            line,
            font=font,
            fill="white",
        )
        try:
            y += font.getbbox(line)[3] + LINE_SPACING
        except:
            y += 30 + LINE_SPACING

    return final


# =========================
# MAIN PIPELINE
# =========================
def generate_carousel_from_arxiv(
    arxiv_url: str, output_dir: Optional[str] = None, use_ollama: bool = True
) -> Dict:
    """
    Complete pipeline: arXiv link → carousel.json + rendered slide images

    Args:
        arxiv_url: Full arXiv URL (e.g., "https://arxiv.org/abs/2301.12345")
        output_dir: Directory to save carousel.json and images
        use_ollama: Whether to use Ollama for LLM (False = use placeholders)

    Returns:
        {
            "carousel_json": {...},
            "slide_images": ["path/to/slide_0.png", ...],
            "output_dir": "/path/to/output",
            "success": True
        }
    """
    if output_dir is None:
        output_dir = OUTPUT_BASE_DIR

    output_dir = Path(output_dir)
    output_dir.mkdir(parents=True, exist_ok=True)

    try:
        # Step 1: Download and extract paper text
        logger.info(f"Processing: {arxiv_url}")
        paper_text, paper = download_and_extract(arxiv_url)

        # Step 2: Generate carousel JSON with slide content
        carousel_data = generate_carousel_json(paper_text, paper)

        carousel_json_path = output_dir / "carousel.json"
        with open(carousel_json_path, "w") as f:
            json.dump(carousel_data, f, indent=2)
        logger.info(f"Saved carousel.json to {carousel_json_path}")

        # Step 3: Download and render PDF first page
        paper_img = download_and_render_first_page(arxiv_url)

        # Step 4: Select a random palette for this post (all slides will use the same palette)
        import random

        palettes = load_palettes_from_file()
        palette_index = random.randint(0, len(palettes) - 1)
        logger.info(f"Selected palette index {palette_index} for this post")

        # Step 5: Generate slide images for each carousel slide
        # Track content slide index separately (for non-hook slides)
        # so each content slide gets its own color from the palette (0-4)
        slide_images = []
        content_slide_index = 0  # Tracks which content slide we're on (0-4)

        for i, slide in enumerate(carousel_data["slides"]):
            slide_text = slide["text"]
            slide_type = slide["type"]

            # For non-title slides, assign the color index in order (0, 1, 2, 3, 4)
            if slide_type != "hook":
                slide_img = generate_slide_image(
                    paper_img,
                    slide_text,
                    slide_type=slide_type,
                    palette_index=palette_index,
                    slide_color_index=content_slide_index,
                )
                content_slide_index += 1  # Move to next color for next content slide
            else:
                # Title/hook slide doesn't use palette colors
                slide_img = generate_slide_image(
                    paper_img,
                    slide_text,
                    slide_type=slide_type,
                    palette_index=palette_index,
                )

            slide_path = output_dir / f"slide_{i}_{slide['type']}.png"
            slide_img.save(slide_path)

            # Convert to base64 for direct frontend display
            buffer = io.BytesIO()
            slide_img.save(buffer, format="PNG")
            img_str = base64.b64encode(buffer.getvalue()).decode()
            data_uri = f"data:image/png;base64,{img_str}"

            slide_images.append(data_uri)
            logger.info(f"Generated slide {i}: {slide_path}")

        # Add image URLs to carousel JSON
        for i, slide in enumerate(carousel_data["slides"]):
            slide["image_url"] = str(slide_images[i])

        # Save updated carousel.json with image URLs (though these are now big data URIs)
        # We might want to save the file paths in the JSON on disk, but return Data URIs?
        # For simplicity, let's save the Data URIs so the debug file mirrors the logical state.
        with open(carousel_json_path, "w") as f:
            json.dump(carousel_data, f, indent=2)

        return {
            "success": True,
            "carousel_json": carousel_data,
            "slide_images": slide_images,
            "output_dir": str(output_dir),
            "carousel_json_path": str(carousel_json_path),
        }

    except Exception as e:
        logger.error(f"Carousel generation error: {e}")
        import traceback

        traceback.print_exc()
        return {"success": False, "error": str(e), "output_dir": str(output_dir)}
