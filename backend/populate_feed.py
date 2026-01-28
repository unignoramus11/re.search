"""
Script to populate the feed with arXiv papers.
Run this to add fresh research papers to your feed!
"""

import requests
import sys

BASE_URL = "http://localhost:8000"

def populate_feed(category="cs.AI", max_papers=5):
    """
    Populate the feed with papers from arXiv.
    
    Args:
        category: arXiv category (e.g., cs.AI, cs.LG, cs.CV)
        max_papers: Number of papers to fetch
    """
    print(f"🔬 Fetching {max_papers} papers from arXiv category: {category}")
    print("⏳ This process includes:")
    print("   • Fetching latest papers from arXiv")
    print("   • Generating 3 unique slides per paper")
    print("   • Creating beautiful backgrounds with Pillow")
    print("   • Generating AI-powered highlights with Gemini")
    print("   • Creating attractive abstracts with emojis")
    print("\n⏱️  This may take 3-5 minutes...")
    print("-" * 60)
    
    try:
        response = requests.post(
            f"{BASE_URL}/api/arxiv/populate-feed",
            params={
                "category": category,
                "max_papers": max_papers
            },
            timeout=300  # 5 minutes timeout
        )
        
        if response.status_code == 200:
            data = response.json()
            print(f"\n✅ Success! Created {data['created_posts']} posts\n")
            
            for post in data['posts']:
                print(f"  📄 {post['paper_title']}")
                print(f"     └─ {post['slides_count']} slides generated\n")
            
            print("🎉 Feed populated successfully!")
            print("Refresh your frontend to see the new posts!")
        else:
            print(f"\n❌ Error: {response.status_code}")
            print(response.text)
            
    except requests.exceptions.ConnectionError:
        print("\n❌ Error: Could not connect to backend")
        print("Make sure the backend server is running at http://localhost:8000")
    except Exception as e:
        print(f"\n❌ Error: {e}")


if __name__ == "__main__":
    # Parse command line arguments
    category = sys.argv[1] if len(sys.argv) > 1 else "cs.AI"
    max_papers = int(sys.argv[2]) if len(sys.argv) > 2 else 5
    
    print("=" * 60)
    print("⚛️ Hadron Feed Populator")
    print("=" * 60)
    
    populate_feed(category, max_papers)
    
    print("\n" + "=" * 60)
    print("\nAvailable categories:")
    print("  • cs.AI - Artificial Intelligence")
    print("  • cs.LG - Machine Learning")
    print("  • cs.CV - Computer Vision")
    print("  • cs.CL - Computation and Language (NLP)")
    print("  • cs.NE - Neural and Evolutionary Computing")
    print("  • cs.RO - Robotics")
    print("\nUsage: python populate_feed.py [category] [max_papers]")
    print("Example: python populate_feed.py cs.CV 3")
