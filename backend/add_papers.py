"""
Add Papers Script for re.search - Where Ideas Collide
Adds papers from papers.json WITHOUT clearing the database
"""

import requests
import json
import os
import time


def load_json_file(filename: str) -> list:
    """Load a JSON file from seed_databank directory"""
    paths_to_try = [
        f"seed_databank/{filename}",
        f"../seed_databank/{filename}",
        f"/app/seed_databank/{filename}",
        os.path.join(os.path.dirname(__file__), "..",
                     "seed_databank", filename),
    ]

    for path in paths_to_try:
        try:
            with open(path, "r") as f:
                return json.load(f)
        except FileNotFoundError:
            continue

    print(f"Warning: Could not find {filename} in seed_databank")
    return []


def add_papers():
    """
    Add papers from papers.json to the database.
    Does NOT clear the database - only adds new papers.
    Uses the /api/arxiv/add-arxiv-link endpoint.
    """
    print("=" * 60)
    print("📄 Adding Papers from papers.json...")
    print("=" * 60)

    papers_data = load_json_file("papers.json")

    if not papers_data:
        print("  No papers data found in papers.json")
        return

    # API endpoint - assuming backend is accessible at localhost:8000
    api_url = "http://localhost:8000/api/arxiv/add-arxiv-link"

    total = len(papers_data)
    success_count = 0
    skipped_count = 0

    for i, paper_data in enumerate(papers_data, 1):
        arxiv_id = paper_data.get("arxiv_id")
        lab_code = paper_data.get("lab_code", "EXT")

        if not arxiv_id:
            print(f"  [{i}/{total}] Skipping entry without arxiv_id")
            skipped_count += 1
            continue

        try:
            print(f"\n  [{i}/{total}] Processing {arxiv_id}...")

            # Call the API endpoint
            response = requests.post(
                api_url,
                json={"arxiv_link": arxiv_id, "lab_code": lab_code},
                timeout=300,  # 5 minute timeout for generation
            )

            if response.status_code == 200:
                result = response.json()
                success_count += 1

                # Display what was created
                if result.get("paper_existed"):
                    print(f"      ⟳ Paper already existed")
                else:
                    print(f"      ✓ Paper created")

                post_status = "⟳" if result.get("post_existed") else "✓"
                reel_status = "⟳" if result.get("reel_existed") else "✓"

                print(f"      {post_status} Post | {reel_status} Reel")
                print(f"      {result.get('message', 'Success')}")

            else:
                print(f"  [{i}/{total}] ✗ API Error: {response.status_code}")
                print(f"      {response.text}")
                skipped_count += 1

        except requests.exceptions.Timeout:
            print(f"  [{i}/{total}] ✗ Timeout - generation took too long")
            skipped_count += 1
        except Exception as e:
            print(f"  [{i}/{total}] ✗ Error processing paper {arxiv_id}: {e}")
            import traceback

            traceback.print_exc()
            skipped_count += 1
            continue

        # Wait 2 minutes before processing the next paper
        if i < total:
            print(f"      ⏳ Waiting 2 minutes before next upload...")
            time.sleep(120)  # 120 seconds = 2 minutes

    print("\n" + "=" * 60)
    print("✅ Paper Addition Complete!")
    print("=" * 60)
    print(f"  Total papers in papers.json: {total}")
    print(f"  Successfully added/updated: {success_count}")
    print(f"  Skipped/Failed: {skipped_count}")
    print("=" * 60)


if __name__ == "__main__":
    add_papers()
