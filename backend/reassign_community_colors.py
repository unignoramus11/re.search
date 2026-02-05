"""
Reassign colors to all communities from constants/community_colors.txt
Run from project root: make reassign-colors
Or directly: docker compose exec backend python -m backend.reassign_community_colors
"""

import os
import random
from sqlmodel import Session, select
from .database import engine
from .models import Community


def load_color_palette():
    """Load colors from constants/community_colors.txt"""
    # Locate the file
    current_dir = os.path.dirname(os.path.abspath(__file__))  # backend
    project_dir = os.path.dirname(current_dir)  # project root
    colors_file_path = os.path.join(
        project_dir, "constants", "community_colors.txt")

    palette_colors = []
    try:
        if os.path.exists(colors_file_path):
            with open(colors_file_path, "r") as f:
                for line in f:
                    color = line.strip()
                    if color and color.startswith("#"):
                        palette_colors.append(color)
            print(f"✅ Loaded {len(palette_colors)} colors from palette")
        else:
            print(f"❌ Error: Colors file not found at {colors_file_path}")
            return []
    except Exception as e:
        print(f"❌ Error reading community_colors.txt: {e}")
        return []

    return palette_colors


def reassign_community_colors(session: Session):
    """Reassign colors to all communities from the palette"""

    # Load color palette
    palette_colors = load_color_palette()
    if not palette_colors:
        print("❌ No colors available in palette. Aborting.")
        return

    # Get all communities
    communities = session.exec(select(Community)).all()

    if not communities:
        print("⚠️  No communities found in database")
        return

    print(f"\n📊 Found {len(communities)} communities")
    print("=" * 60)

    # Shuffle palette to randomize assignment
    random.shuffle(palette_colors)

    # Assign colors
    updated = 0
    for idx, community in enumerate(communities):
        # Get color from palette (cycle if we have more communities than colors)
        new_color = palette_colors[idx % len(palette_colors)]
        old_color = community.color

        community.color = new_color
        session.add(community)

        print(
            f"  {community.display_name:30} {old_color or 'None':10} → {new_color}")
        updated += 1

    # Commit changes
    session.commit()

    print("=" * 60)
    print(f"✅ Updated {updated} communities with new colors")
    print()


if __name__ == "__main__":
    print()
    print("=" * 60)
    print("🎨 Reassigning Community Colors from Palette")
    print("=" * 60)
    print()

    with Session(engine) as session:
        reassign_community_colors(session)

    print("=" * 60)
    print("✅ Done!")
    print("=" * 60)
    print()
