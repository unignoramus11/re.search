"""
AI Content Generation Service
Handles image generation using FREE tools and text-to-speech for podcasts
Uses only Gemini API (free) + Pillow (free) - NO PAID SERVICES!
"""

import os
from gtts import gTTS
from typing import Optional
import tempfile
import base64
import random


def generate_paper_image(prompt: str, output_path: Optional[str] = None) -> Optional[str]:
    """
    Generate an attractive image using FREE Pillow library.
    Creates beautiful gradient backgrounds with geometric patterns.
    No paid services required!
    
    Args:
        prompt: Image generation prompt (used for text overlay)
        output_path: Optional path to save image
        
    Returns:
        Base64 data URL of generated image
    """
    try:
        from PIL import Image, ImageDraw, ImageFont, ImageFilter
        import io
        import math
        
        # Image dimensions (optimized for social media)
        width, height = 1080, 1080
        
        # Expanded gradient color schemes for variety
        color_schemes = [
            # Purple-Blue (AI/Tech)
            {"start": (88, 86, 214), "end": (52, 168, 235), "accent": (168, 85, 247), "text": (255, 255, 255)},
            # Orange-Pink (Creative)
            {"start": (251, 146, 60), "end": (236, 72, 153), "accent": (251, 113, 133), "text": (255, 255, 255)},
            # Green-Teal (Science)
            {"start": (16, 185, 129), "end": (6, 182, 212), "accent": (34, 211, 238), "text": (255, 255, 255)},
            # Indigo-Purple (Deep Learning)
            {"start": (99, 102, 241), "end": (168, 85, 247), "accent": (196, 181, 253), "text": (255, 255, 255)},
            # Red-Orange (Innovation)
            {"start": (239, 68, 68), "end": (249, 115, 22), "accent": (251, 146, 60), "text": (255, 255, 255)},
            # Blue-Cyan (Research)
            {"start": (59, 130, 246), "end": (14, 165, 233), "accent": (125, 211, 252), "text": (255, 255, 255)},
            # Pink-Purple (Innovation)
            {"start": (236, 72, 153), "end": (147, 51, 234), "accent": (232, 121, 249), "text": (255, 255, 255)},
            # Emerald-Green (Bio/Medicine)
            {"start": (5, 150, 105), "end": (16, 185, 129), "accent": (52, 211, 153), "text": (255, 255, 255)},
        ]
        
        scheme = random.choice(color_schemes)
        
        # Create image with advanced gradient
        img = Image.new('RGB', (width, height))
        draw = ImageDraw.Draw(img)
        
        # Choose gradient direction randomly
        gradient_type = random.choice(['vertical', 'diagonal', 'radial'])
        
        if gradient_type == 'vertical':
            # Vertical gradient
            for y in range(height):
                ratio = y / height
                r = int(scheme["start"][0] * (1 - ratio) + scheme["end"][0] * ratio)
                g = int(scheme["start"][1] * (1 - ratio) + scheme["end"][1] * ratio)
                b = int(scheme["start"][2] * (1 - ratio) + scheme["end"][2] * ratio)
                draw.rectangle([(0, y), (width, y + 1)], fill=(r, g, b))
        
        elif gradient_type == 'diagonal':
            # Diagonal gradient
            for y in range(height):
                for x in range(width):
                    ratio = (x + y) / (width + height)
                    r = int(scheme["start"][0] * (1 - ratio) + scheme["end"][0] * ratio)
                    g = int(scheme["start"][1] * (1 - ratio) + scheme["end"][1] * ratio)
                    b = int(scheme["start"][2] * (1 - ratio) + scheme["end"][2] * ratio)
                    draw.point((x, y), fill=(r, g, b))
        
        else:  # radial
            # Radial gradient from center
            center_x, center_y = width // 2, height // 2
            max_distance = math.sqrt(center_x**2 + center_y**2)
            
            for y in range(height):
                for x in range(width):
                    distance = math.sqrt((x - center_x)**2 + (y - center_y)**2)
                    ratio = min(distance / max_distance, 1.0)
                    r = int(scheme["start"][0] * (1 - ratio) + scheme["end"][0] * ratio)
                    g = int(scheme["start"][1] * (1 - ratio) + scheme["end"][1] * ratio)
                    b = int(scheme["start"][2] * (1 - ratio) + scheme["end"][2] * ratio)
                    draw.point((x, y), fill=(r, g, b))
        
        # Add geometric patterns (circles, lines, mesh, waves)
        pattern_type = random.choice(['circles', 'lines', 'mesh', 'dots', 'waves', 'hexagon'])
        
        overlay = Image.new('RGBA', (width, height), (255, 255, 255, 0))
        overlay_draw = ImageDraw.Draw(overlay)
        
        if pattern_type == 'circles':
            # Add decorative circles with varying sizes
            for _ in range(random.randint(6, 12)):
                x = random.randint(-200, width + 200)
                y = random.randint(-200, height + 200)
                size = random.randint(120, 450)
                opacity = random.randint(5, 25)
                overlay_draw.ellipse(
                    [x - size, y - size, x + size, y + size],
                    fill=(*scheme["accent"], opacity)
                )
        
        elif pattern_type == 'lines':
            # Add diagonal lines
            for i in range(0, width + height, random.randint(80, 150)):
                overlay_draw.line(
                    [(i, 0), (0, i)],
                    fill=(*scheme["accent"], 15),
                    width=random.randint(2, 5)
                )
        
        elif pattern_type == 'mesh':
            # Add mesh pattern
            spacing = random.randint(100, 200)
            for x in range(0, width, spacing):
                overlay_draw.line([(x, 0), (x, height)], fill=(*scheme["accent"], 10), width=2)
            for y in range(0, height, spacing):
                overlay_draw.line([(0, y), (width, y)], fill=(*scheme["accent"], 10), width=2)
        
        elif pattern_type == 'dots':
            # Add random dots
            for _ in range(random.randint(40, 80)):
                x = random.randint(0, width)
                y = random.randint(0, height)
                size = random.randint(3, 15)
                overlay_draw.ellipse(
                    [x - size, y - size, x + size, y + size],
                    fill=(*scheme["accent"], random.randint(20, 60))
                )
        
        elif pattern_type == 'waves':
            # Add wavy lines
            for i in range(0, height, random.randint(60, 120)):
                points = [(x, i + math.sin(x / 80) * 30) for x in range(0, width, 10)]
                for j in range(len(points) - 1):
                    overlay_draw.line(
                        [points[j], points[j + 1]],
                        fill=(*scheme["accent"], 15),
                        width=3
                    )
        
        else:  # hexagon/complex
            # Add diagonal crossing lines for complexity
            for i in range(0, width, random.randint(100, 180)):
                overlay_draw.line(
                    [(i, 0), (i + 200, height)],
                    fill=(*scheme["accent"], 12),
                    width=2
                )
                overlay_draw.line(
                    [(width - i, 0), (width - i - 200, height)],
                    fill=(*scheme["accent"], 12),
                    width=2
                )
        
        img = Image.alpha_composite(img.convert('RGBA'), overlay).convert('RGB')
        
        img = Image.alpha_composite(img.convert('RGBA'), overlay).convert('RGB')
        
        # Add subtle texture/grain
        img = img.filter(ImageFilter.GaussianBlur(radius=0.5))
        
        # Prepare text - limit and clean
        text = prompt[:150].strip()
        if len(text) > 100:
            # Find last complete word
            text = text[:100]
            last_space = text.rfind(' ')
            if last_space > 50:
                text = text[:last_space] + "..."
        
        # Try to load fancy professional fonts
        try:
            # Try to use nice professional fonts (Windows)
            fonts_to_try = [
                ("segoeuib.ttf", 52),  # Segoe UI Bold
                ("calibrib.ttf", 52),  # Calibri Bold  
                ("arialbd.ttf", 52),   # Arial Bold
                ("Arial.ttf", 52),
            ]
            
            font_large = None
            font_medium = None
            
            for font_name, size in fonts_to_try:
                try:
                    font_large = ImageFont.truetype(font_name, size)
                    font_medium = ImageFont.truetype(font_name, int(size * 0.75))
                    break
                except:
                    continue
            
            if not font_large:
                font_large = ImageFont.load_default()
                font_medium = ImageFont.load_default()
                
        except:
            font_large = ImageFont.load_default()
            font_medium = ImageFont.load_default()
        
        # Word wrap the text intelligently
        draw = ImageDraw.Draw(img)
        words = text.split()
        lines = []
        current_line = []
        max_width = width - 120  # Padding on sides
        
        for word in words:
            current_line.append(word)
            test_line = ' '.join(current_line)
            bbox = draw.textbbox((0, 0), test_line, font=font_medium)
            line_width = bbox[2] - bbox[0]
            
            if line_width > max_width:
                if len(current_line) > 1:
                    current_line.pop()
                    lines.append(' '.join(current_line))
                    current_line = [word]
                else:
                    # Word too long, add anyway
                    lines.append(word)
                    current_line = []
        
        if current_line:
            lines.append(' '.join(current_line))
        
        # Limit to 5 lines for readability
        lines = lines[:5]
        
        # Calculate text positioning (centered vertically) - reduced line height
        line_height = 50  # Reduced from 70 to 50 for tighter spacing
        total_text_height = len(lines) * line_height
        y_start = (height - total_text_height) // 2
        
        # Create a semi-transparent text background box
        if lines:
            # Calculate box dimensions
            max_line_width = 0
            for line in lines:
                bbox = draw.textbbox((0, 0), line, font=font_medium)
                line_width = bbox[2] - bbox[0]
                max_line_width = max(max_line_width, line_width)
            
            box_padding = 40
            box_x = (width - max_line_width) // 2 - box_padding
            box_y = y_start - box_padding
            box_width = max_line_width + (box_padding * 2)
            box_height = total_text_height + (box_padding * 2)
            
            # Draw semi-transparent rounded rectangle
            box_overlay = Image.new('RGBA', (width, height), (255, 255, 255, 0))
            box_draw = ImageDraw.Draw(box_overlay)
            box_draw.rounded_rectangle(
                [box_x, box_y, box_x + box_width, box_y + box_height],
                radius=20,
                fill=(0, 0, 0, 120)
            )
            img = Image.alpha_composite(img.convert('RGBA'), box_overlay).convert('RGB')
        
        # Draw text with shadow for depth
        draw = ImageDraw.Draw(img)
        y_offset = y_start
        
        for line in lines:
            bbox = draw.textbbox((0, 0), line, font=font_medium)
            text_width = bbox[2] - bbox[0]
            x = (width - text_width) // 2
            
            # Shadow (offset)
            draw.text((x + 2, y_offset + 2), line, fill=(0, 0, 0, 180), font=font_medium)
            # Main text
            draw.text((x, y_offset), line, fill=scheme["text"], font=font_medium)
            
            y_offset += line_height
            y_offset += line_height
        
        # Add "arXiv Research" badge in top-right corner
        try:
            font_badge = ImageFont.truetype("arial.ttf", 28)
        except:
            font_badge = font_medium
            
        badge_text = "arXiv Research"
        bbox = draw.textbbox((0, 0), badge_text, font=font_badge)
        badge_width = bbox[2] - bbox[0] + 50
        badge_height = 55
        badge_x = width - badge_width - 40
        badge_y = 40
        
        # Badge background
        badge_overlay = Image.new('RGBA', (width, height), (255, 255, 255, 0))
        badge_draw = ImageDraw.Draw(badge_overlay)
        badge_draw.rounded_rectangle(
            [badge_x, badge_y, badge_x + badge_width, badge_y + badge_height],
            radius=28,
            fill=(255, 255, 255, 240)
        )
        img = Image.alpha_composite(img.convert('RGBA'), badge_overlay).convert('RGB')
        
        # Badge text
        draw = ImageDraw.Draw(img)
        badge_text_x = badge_x + 25
        badge_text_y = badge_y + 12
        draw.text((badge_text_x, badge_text_y), badge_text, fill=(40, 40, 40), font=font_badge)
        
        # Convert to base64 data URL
        buffer = io.BytesIO()
        img.save(buffer, format='PNG', optimize=True, quality=95)
        img_str = base64.b64encode(buffer.getvalue()).decode()
        return f"data:image/png;base64,{img_str}"
        
    except Exception as e:
        print(f"Error generating image: {e}")
        import traceback
        traceback.print_exc()
        # Ultra-simple fallback
        return generate_simple_placeholder(prompt)


def generate_simple_placeholder(text: str, width: int = 1024, height: int = 768) -> str:
    """
    Generate a very simple placeholder image (fallback of the fallback).
    
    Args:
        text: Text to display
        width: Image width
        height: Image height
        
    Returns:
        Data URL of generated image
    """
    try:
        from PIL import Image, ImageDraw
        import io
        
        # Simple gradient
        img = Image.new('RGB', (width, height))
        draw = ImageDraw.Draw(img)
        
        for y in range(height):
            ratio = y / height
            color = int(45 + ratio * 30)
            draw.rectangle([(0, y), (width, y + 1)], fill=(color, color + 10, color + 27))
        
        # Convert to base64
        buffer = io.BytesIO()
        img.save(buffer, format='PNG')
        img_str = base64.b64encode(buffer.getvalue()).decode()
        return f"data:image/png;base64,{img_str}"
        
    except Exception as e:
        print(f"Error in simple placeholder: {e}")
        # Absolute fallback - external service
        return f"https://via.placeholder.com/{width}x{height}/667eea/ffffff?text=Research+Paper"


def generate_podcast_audio(script: str, output_path: str = None, lang: str = 'en') -> Optional[str]:
    """
    Generate podcast audio from script using FREE gTTS.
    
    Args:
        script: Podcast script text
        output_path: Path to save audio file
        lang: Language code (default: 'en')
        
    Returns:
        Path to generated audio file or None if generation fails
    """
    try:
        # Clean script (remove speaker labels for TTS)
        import re
        cleaned_script = re.sub(r'^(Alex|Sam):\s*', '', script, flags=re.MULTILINE)
        
        # Generate audio using FREE gTTS
        tts = gTTS(text=cleaned_script, lang=lang, slow=False)
        
        # Save to file
        if not output_path:
            # Create temp file
            temp_file = tempfile.NamedTemporaryFile(delete=False, suffix='.mp3')
            output_path = temp_file.name
            temp_file.close()
        
        tts.save(output_path)
        return output_path
        
    except Exception as e:
        print(f"Error generating podcast audio: {e}")
        return None
