import argparse
import json
import logging
import os
import sys
from datetime import datetime
from typing import Optional

import kagglehub
from sqlmodel import Session
from tqdm import tqdm

# Add parent directory to path to allow imports
sys.path.append(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from backend.database import engine
from backend.papers_service import add_paper_to_database

# Setup logging
logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s - %(levelname)s - %(message)s",
    handlers=[
        logging.FileHandler("arxiv_import.log"),
        logging.StreamHandler()
    ]
)

logger = logging.getLogger(__name__)

# Checkpoint file to store the last processed arxiv_id
CHECKPOINT_FILE = "arxiv_import_checkpoint.txt"
FAILURES_FILE = "arxiv_import_failures.log"

def load_checkpoint() -> Optional[str]:
    """Load the last processed arxiv_id from checkpoint file."""
    if os.path.exists(CHECKPOINT_FILE):
        try:
            with open(CHECKPOINT_FILE, "r") as f:
                return f.read().strip()
        except Exception as e:
            logger.error(f"Failed to load checkpoint: {e}")
    return None

def save_checkpoint(arxiv_id: str):
    """Save the last processed arxiv_id to checkpoint file."""
    try:
        with open(CHECKPOINT_FILE, "w") as f:
            f.write(arxiv_id)
    except Exception as e:
        logger.error(f"Failed to save checkpoint: {e}")

def log_failure(arxiv_id: str, error: str):
    """Log failed imports to a separate file."""
    try:
        with open(FAILURES_FILE, "a") as f:
            f.write(f"{datetime.now()} - {arxiv_id}: {error}\n")
    except Exception as e:
        logger.error(f"Failed to log failure: {e}")

def parse_metadata(paper_data: dict) -> dict:
    """Parse Kaggle dataset format to our format."""
    # Kaggle format:
    # "id": "0704.0001",
    # "submitter": "Pavel Nadolsky",
    # "authors": "C. Balázs, E. L. Berger, P. M. Nadolsky, C.-P. Yuan",
    # "title": "Calculation of prompt diphoton production cross sections at Tevatron and LHC energies",
    # "comments": "37 pages, 15 figures; published version",
    # "journal-ref": "Phys.Rev.D76:013009,2007",
    # "doi": "10.1103/PhysRevD.76.013009",
    # "report-no": "ANL-HEP-PR-07-12",
    # "categories": "hep-ph",
    # "license": None,
    # "abstract": "  A fully differential calculation in perturbative quantum chromodynamics is\npresented...\n",
    # "versions": [...],
    # "update_date": "2008-11-26"

    # Clean abstract and title
    title = paper_data.get("title", "").replace("\n", " ").strip()
    abstract = paper_data.get("abstract", "").strip()
    
    # Extract year from update_date if possible, else current time
    published_date = None
    if paper_data.get("update_date"):
        try:
            published_date = datetime.strptime(paper_data["update_date"], "%Y-%m-%d")
        except:
            published_date = datetime.utcnow()
            
    # Parse categories
    categories_str = paper_data.get("categories", "")
    categories = categories_str.split() if categories_str else []
    
    return {
        "arxiv_id": paper_data.get("id"),
        "title": title,
        "abstract": abstract,
        "authors": paper_data.get("authors", ""),
        "url": f"https://arxiv.org/abs/{paper_data.get('id')}",
        "pdf_url": f"https://arxiv.org/pdf/{paper_data.get('id')}.pdf",
        "published_date": published_date,
        "categories": categories,
    }

def import_papers(json_path: str, limit: int = None, test_mode: bool = False):
    """
    Import papers from large JSON lines file.
    
    Args:
        json_path: Path to the arXiv metadata JSON file
        limit: Maximum number of papers to process
        test_mode: If True, only print what would happen
    """
    if not json_path or not os.path.exists(json_path):
        logger.info("Dataset not found locally. Attempting download via kagglehub...")
        try:
            # Download latest version
            path = kagglehub.dataset_download("Cornell-University/arxiv")
            logger.info(f"Dataset downloaded to: {path}")
            
            # Find the json file in the downloaded directory
            found_json = None
            for root, dirs, files in os.walk(path):
                for file in files:
                    if file.endswith(".json") and "metadata" in file:
                        found_json = os.path.join(root, file)
                        break
                if found_json:
                    break
            
            if found_json:
                json_path = found_json
                logger.info(f"Found metadata file: {json_path}")
            else:
                logger.error("Could not find relevant JSON file in downloaded dataset")
                return
                
        except Exception as e:
            logger.error(f"Failed to download dataset: {e}")
            logger.error("Please ensure you are authenticated. Run 'import kagglehub; kagglehub.login()' locally first.")
            return

    logger.info(f"Starting import from {json_path}")
    if limit:
        logger.info(f"Limit set to {limit} papers")
    
    last_id = load_checkpoint()
    if last_id:
        logger.info(f"Resuming from checkpoint: {last_id}")
    
    count = 0
    skipped_existing = 0
    skipped_low_quality = 0
    processed = 0
    resumed = False if last_id else True
    
    # Open valid session
    with Session(engine) as session:
        # Determine total size for progress bar if possible (approximate)
        # 1.7M lines roughly
        total_estimated = 1700000 
        
        # We need to read line by line because the file is often JSON Lines (ndjson)
        # Kaggle dataset is usually line-delimited JSON
        
        with open(json_path, 'r', encoding='utf-8') as f:
            pbar = tqdm(total=limit if limit else total_estimated, desc="Processing")
            
            for line in f:
                if limit and processed >= limit:
                    break
                    
                try:
                    paper_data = json.loads(line)
                    arxiv_id = paper_data.get('id')
                    
                    # Handle Resume
                    if not resumed:
                        if arxiv_id == last_id:
                            resumed = True
                            logger.info(f"Found checkpoint {last_id}, resuming import...")
                        pbar.update(1)
                        continue

                    # Filter for High Quality Papers
                    # We consider a paper high quality if it has a DOI or journal-ref
                    is_high_quality = bool(paper_data.get('doi') or paper_data.get('journal-ref'))
                    
                    if not is_high_quality:
                        skipped_low_quality += 1
                        pbar.update(1)
                        continue
                    
                    # Process Paper
                    parsed = parse_metadata(paper_data)
                    
                    if test_mode:
                        logger.info(f"[TEST] Would import: {arxiv_id} - {parsed['title'][:50]}...")
                        processed += 1
                        pbar.update(1)
                        continue

                    # Check if exists (fast check before full add logic)
                    # Note: add_paper_to_database does this check, but we want to know for logging
                    # For huge scale, maybe we trust add_paper_to_database to handle it
                    
                    try:
                        # Add paper AND generate all content
                        # This might take time per paper due to generation
                        paper, post, reel, podcast = add_paper_to_database(
                            session=session,
                            arxiv_id=parsed["arxiv_id"],
                            title=parsed["title"],
                            abstract=parsed["abstract"],
                            authors=parsed["authors"],
                            url=parsed["url"],
                            pdf_url=parsed["pdf_url"],
                            published_date=parsed["published_date"],
                            categories=parsed["categories"],
                            create_post=True,    # Generate Posts
                            create_reel=True,    # Generate Reels
                            create_podcast=True  # Generate Podcasts
                        )
                        
                        processed += 1
                        save_checkpoint(arxiv_id)
                        
                    except Exception as e:
                        logger.error(f"Error processing {arxiv_id}: {e}")
                        log_failure(arxiv_id, str(e))
                        # Continue to next paper even if one fails
                        
                    pbar.update(1)
                    
                except json.JSONDecodeError:
                    logger.error("Failed to decode JSON line")
                except Exception as e:
                    logger.error(f"Unexpected error: {e}")
                    
            pbar.close()

    logger.info("Import process completed.")
    logger.info(f"Processed: {processed}")
    logger.info(f"Skipped (Low Quality): {skipped_low_quality}")

if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Bulk import arXiv papers with content generation")
    parser.add_argument("--json-path", type=str, required=False, help="Path to arxiv-metadata-oai-snapshot.json (optional, will download if missing)")
    parser.add_argument("--limit", type=int, help="Limit number of papers to process")
    parser.add_argument("--test", action="store_true", help="Test mode (no DB writes)")
    
    args = parser.parse_args()
    
    import_papers(args.json_path, args.limit, args.test)
