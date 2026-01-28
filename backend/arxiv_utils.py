import feedparser
import urllib.parse
from datetime import datetime
from typing import List, Dict, Optional
from google import genai
from .api_key_manager import gemini_key_manager
import re

ARXIV_API_URL = "http://export.arxiv.org/api/query"


def fetch_arxiv_papers(query: str, max_results: int = 5) -> List[Dict]:
    """
    Fetches papers from Arxiv API based on a search query.

    Args:
        query: The search query (e.g., 'cat:cs.CV')
        max_results: Number of papers to fetch

    Returns:
        List of dicts containing paper details (title, abstract, authors, url, published_date)
    """
    # Construct query URL
    encoded_query = urllib.parse.quote(query)
    url = f"{ARXIV_API_URL}?search_query={encoded_query}&start=0&max_results={max_results}&sortBy=submittedDate&sortOrder=descending"

    print(f"Fetching from Arxiv: {query}...")
    feed = feedparser.parse(url)

    papers = []

    for entry in feed.entries:
        # Extract authors
        authors = ", ".join([author.name for author in entry.authors])

        # Parse published date (e.g., '2023-10-25T14:00:00Z')
        try:
            published_date = datetime.strptime(
                entry.published, "%Y-%m-%dT%H:%M:%SZ")
        except ValueError:
            published_date = datetime.now()

        # Extract arXiv ID from link
        arxiv_id = entry.id.split('/abs/')[-1] if '/abs/' in entry.id else None

        # Get PDF link
        pdf_link = None
        for link in entry.links:
            if link.get('type') == 'application/pdf':
                pdf_link = link.get('href')
                break
        if not pdf_link and arxiv_id:
            pdf_link = f"https://arxiv.org/pdf/{arxiv_id}.pdf"

        paper = {
            "title": entry.title.replace("\n", " "),
            "abstract": entry.summary.replace("\n", " "),
            "authors": authors,
            "url": entry.link,
            "pdf_url": pdf_link,
            "arxiv_id": arxiv_id,
            "published_date": published_date,
            "categories": [tag['term'] for tag in entry.tags] if hasattr(entry, 'tags') else []
        }
        papers.append(paper)

    return papers


def generate_paper_summary(paper_title: str, paper_abstract: str, summary_type: str = "short") -> Optional[str]:
    """
    Generate a summary of a paper using Gemini AI.

    Args:
        paper_title: Title of the paper
        paper_abstract: Abstract of the paper
        summary_type: Type of summary ('short', 'social', 'detailed')

    Returns:
        Generated summary text or None if generation fails
    """
    if not gemini_key_manager.has_keys():
        return None

    try:
        api_key = gemini_key_manager.get_key()
        client = genai.Client(api_key=api_key)

        prompts = {
            "short": f"""Summarize this research paper in 2-3 engaging sentences for a social media post.
Make it accessible and interesting.

Title: {paper_title}
Abstract: {paper_abstract}

Summary:""",
            "social": f"""Create an engaging social media caption for this research paper.
Keep it under 250 characters, make it exciting, and include relevant hashtags.

Title: {paper_title}
Abstract: {paper_abstract}

Caption:""",
            "detailed": f"""Provide a detailed but accessible explanation of this research paper.
Include: What problem it solves, the key innovation, why it matters, and potential impact.
Write in 4-5 sentences for a general tech audience.

Title: {paper_title}
Abstract: {paper_abstract}

Explanation:"""
        }

        prompt = prompts.get(summary_type, prompts["short"])
        response = client.models.generate_content(
            model="gemini-2.5-pro",
            contents=prompt
        )
        return response.text.strip()

    except Exception as e:
        print(f"Error generating summary with Gemini: {e}")
        return None


def generate_multi_slide_descriptions(paper_title: str, paper_abstract: str, num_slides: int = 3) -> List[str]:
    """
    Generate multiple slide descriptions for a paper using Gemini AI.

    Args:
        paper_title: Title of the paper
        paper_abstract: Abstract of the paper
        num_slides: Number of slides to generate (2-5)

    Returns:
        List of slide descriptions
    """
    if not gemini_key_manager.has_keys():
        # Fallback: split abstract into chunks
        words = paper_abstract.split()
        chunk_size = len(words) // num_slides
        return [" ".join(words[i*chunk_size:(i+1)*chunk_size]) for i in range(num_slides)]

    try:
        api_key = gemini_key_manager.get_key()
        client = genai.Client(api_key=api_key)

        prompt = f"""Create {num_slides} engaging slide descriptions for this research paper.
Each slide should be 1-2 sentences and cover a different aspect:
- Slide 1: The problem and motivation
- Slide 2: The key innovation/approach
- Slide 3: Results and impact
{f"- Slide 4: Future implications" if num_slides >= 4 else ""}
{f"- Slide 5: Why this matters" if num_slides >= 5 else ""}

Make each slide engaging and accessible for a social media audience.

Title: {paper_title}
Abstract: {paper_abstract}

Format your response as:
SLIDE1: [text]
SLIDE2: [text]
SLIDE3: [text]
etc.
"""

        response = client.models.generate_content(
            model="gemini-2.5-pro",
            contents=prompt
        )
        text = response.text.strip()

        # Parse slides
        slides = []
        for i in range(1, num_slides + 1):
            match = re.search(
                rf'SLIDE{i}:\s*(.+?)(?=SLIDE{i+1}:|$)', text, re.DOTALL)
            if match:
                slides.append(match.group(1).strip())

        # Fallback if parsing failed
        if len(slides) < num_slides:
            lines = text.split('\n')
            slides = [line.strip()
                      for line in lines if line.strip()][:num_slides]

        return slides[:num_slides]

    except Exception as e:
        print(f"Error generating slides with Gemini: {e}")
        # Fallback
        words = paper_abstract.split()
        chunk_size = max(len(words) // num_slides, 20)
        return [" ".join(words[i*chunk_size:(i+1)*chunk_size]) for i in range(min(num_slides, len(words)//chunk_size))]


def generate_image_prompt(paper_title: str, paper_abstract: str, slide_text: str = "") -> str:
    """
    Generate an image prompt for AI image generation based on paper content.

    Args:
        paper_title: Title of the paper
        paper_abstract: Abstract of the paper
        slide_text: Optional specific slide text

    Returns:
        Image generation prompt
    """
    if not gemini_key_manager.has_keys():
        # Fallback: simple prompt
        return f"Abstract visualization of: {paper_title[:100]}"

    try:
        api_key = gemini_key_manager.get_key()
        client = genai.Client(api_key=api_key)

        content = slide_text if slide_text else paper_abstract[:500]

        prompt = f"""Create a detailed image generation prompt for an AI image generator.
The image should visually represent this research paper concept in an abstract, modern, professional style.

Title: {paper_title}
Content: {content}

Requirements:
- Describe visual elements, colors, composition
- Make it modern and professional
- Suitable for a research social media post
- Keep it under 200 characters

Image prompt:"""

        response = client.models.generate_content(
            model="gemini-2.5-pro",
            contents=prompt
        )
        return response.text.strip()[:200]

    except Exception as e:
        print(f"Error generating image prompt: {e}")
        return f"Modern abstract visualization representing: {paper_title[:80]}"


def generate_attractive_abstract(paper_title: str, paper_abstract: str) -> str:
    """
    Generate an attractive, engaging version of the abstract with emojis and bullet points.

    Args:
        paper_title: Title of the paper
        paper_abstract: Original abstract

    Returns:
        Formatted, attractive abstract with emojis and bullet points
    """
    if not gemini_key_manager.has_keys():
        # Fallback: just format the abstract nicely
        return f"📄 **{paper_title}**\\n\\n{paper_abstract}"

    try:
        api_key = gemini_key_manager.get_key()
        client = genai.Client(api_key=api_key)

        prompt = f"""Rewrite this research paper abstract to make it engaging and attractive for social media.

Requirements:
- Start with 1-2 relevant emojis
- Use bullet points (•) to break down key points
- Make it accessible and exciting
- Keep technical accuracy but simplify language
- Include 2-3 relevant emojis throughout
- Format with clear sections
- Keep it under 400 words

Title: {paper_title}
Abstract: {paper_abstract}

Attractive version:"""

        response = client.models.generate_content(
            model="gemini-2.5-pro",
            contents=prompt
        )
        return response.text.strip()

    except Exception as e:
        print(f"Error generating attractive abstract: {e}")
        # Fallback formatting
        return f"📄 **Abstract**\\n\\n{paper_abstract}"
