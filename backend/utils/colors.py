
import os
import random
from sqlmodel import Session, select
# We need to import Community locally or inside function to avoid circular imports? 
# Type hinting might need it. Using 'Any' or careful import.
# Actually passing session and querying implies we need the model.
# But Models are in backend/models.py. Utils should be fine importing models.

# Assuming we can import Community from backend.models
# But to be safe from circular imports if models import utils (unlikely), we'll do:
# from backend.models import Community

def get_unique_community_color(session: Session, community_model) -> str:
    """
    Pick a unique color from palettes.txt.
    If all taken, generate a random one.
    """
    # Locate the file
    current_dir = os.path.dirname(os.path.abspath(__file__)) # backend/utils
    backend_dir = os.path.dirname(current_dir) # backend
    project_dir = os.path.dirname(backend_dir) # project root
    colors_file_path = os.path.join(project_dir, "constants", "community_colors.txt")
    
    palette_colors = []
    try:
        if os.path.exists(colors_file_path):
            with open(colors_file_path, "r") as f:
                for line in f:
                    # Line format: One color per line, e.g. #FF5733
                    color = line.strip()
                    if color and color.startswith("#"):
                        palette_colors.append(color)
        else:
            print(f"Warning: Colors file not found at {colors_file_path}")
    except Exception as e:
        print(f"Error reading community_colors.txt: {e}")
        palette_colors = ["#3b82f6", "#ef4444", "#10b981", "#f59e0b", "#8b5cf6"]

    # Get existing used colors
    existing_communities = session.exec(select(community_model)).all()
    used_colors = {c.color for c in existing_communities if c.color}

    # Find available
    available_colors = [c for c in palette_colors if c not in used_colors]

    if available_colors:
        return random.choice(available_colors)
    
    # Fallback to random
    while True:
        r = lambda: random.randint(0,255)
        random_color = '#%02X%02X%02X' % (r(),r(),r())
        if random_color not in used_colors:
            return random_color
