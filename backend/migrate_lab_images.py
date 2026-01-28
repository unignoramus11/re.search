"""
Migration script to convert lab images from URL paths to blob storage.
This script:
1. Adds image_data and image_mime_type columns to the lab table (if needed)
2. Reads existing image files from disk
3. Stores them as blobs in the database
4. Removes the old image_url column (optional)

Run this script once to migrate existing data.
"""

import os
import sqlite3
import json


def get_db_path():
    """Get the database path from environment or default"""
    return os.environ.get("SQLITE_DB_PATH", "/data/database.db")


def load_image_as_bytes(logo_path: str, base_paths: list) -> tuple:
    """
    Load an image file as bytes and determine its MIME type.
    Returns (image_bytes, mime_type) or (None, None) if not found.
    """
    if not logo_path:
        return None, None

    # Handle various path formats
    # From URL like http://localhost:8000/assets/lab_logos/cvit.png
    if "://" in logo_path:
        # Extract just the filename/path after /assets/
        if "/assets/" in logo_path:
            logo_path = logo_path.split("/assets/")[1]

    # From relative path like ./assets/lab_logos/cvit.png
    if logo_path.startswith("./"):
        logo_path = logo_path[2:]

    # If it starts with assets/, prepend path correctly
    if logo_path.startswith("assets/"):
        logo_path = logo_path  # Keep as is

    for base_path in base_paths:
        full_path = os.path.join(base_path, logo_path)
        try:
            with open(full_path, "rb") as f:
                image_bytes = f.read()
                ext = os.path.splitext(logo_path)[1].lower()
                mime_types = {
                    ".png": "image/png",
                    ".jpg": "image/jpeg",
                    ".jpeg": "image/jpeg",
                    ".gif": "image/gif",
                    ".webp": "image/webp",
                    ".svg": "image/svg+xml",
                }
                mime_type = mime_types.get(ext, "image/png")
                print(f"  Loaded: {full_path} ({len(image_bytes)} bytes)")
                return image_bytes, mime_type
        except FileNotFoundError:
            continue

    print(f"  Warning: Could not find image file: {logo_path}")
    return None, None


def migrate_database():
    """Run the migration to convert image URLs to blobs"""
    db_path = get_db_path()
    print(f"Migrating database: {db_path}")

    # Base paths to search for images
    base_paths = [
        "seed_databank",
        "../seed_databank",
        "/app/seed_databank",
        os.path.join(os.path.dirname(__file__), "..", "seed_databank"),
    ]

    # Also load labs_data.json for reference
    labs_data = {}
    for base_path in base_paths:
        try:
            labs_file = os.path.join(base_path, "labs_data.json")
            with open(labs_file, "r") as f:
                labs_list = json.load(f)
                labs_data = {lab["code"]: lab.get("logo") for lab in labs_list}
                print(f"Loaded labs_data.json from {labs_file}")
                break
        except FileNotFoundError:
            continue

    conn = sqlite3.connect(db_path)
    cursor = conn.cursor()

    try:
        # Check current table structure
        cursor.execute("PRAGMA table_info(lab)")
        columns = {col[1] for col in cursor.fetchall()}
        print(f"Current lab table columns: {columns}")

        # Add new columns if they don't exist
        if "image_data" not in columns:
            print("Adding image_data column...")
            cursor.execute("ALTER TABLE lab ADD COLUMN image_data BLOB")

        if "image_mime_type" not in columns:
            print("Adding image_mime_type column...")
            cursor.execute(
                "ALTER TABLE lab ADD COLUMN image_mime_type TEXT DEFAULT 'image/png'")

        # Get all labs
        cursor.execute("SELECT id, code, image_url FROM lab")
        labs = cursor.fetchall()
        print(f"\nFound {len(labs)} labs to migrate")

        for lab_id, code, image_url in labs:
            print(f"\nProcessing lab: {code} (id={lab_id})")

            # Try to find image from multiple sources
            image_path = None

            # First try labs_data.json
            if code in labs_data and labs_data[code]:
                image_path = labs_data[code]
                print(f"  Using path from labs_data.json: {image_path}")
            elif image_url:
                image_path = image_url
                print(f"  Using existing image_url: {image_url}")

            if image_path:
                image_bytes, mime_type = load_image_as_bytes(
                    image_path, base_paths)

                if image_bytes:
                    cursor.execute(
                        "UPDATE lab SET image_data = ?, image_mime_type = ? WHERE id = ?",
                        (image_bytes, mime_type, lab_id)
                    )
                    print(
                        f"  ✓ Stored {len(image_bytes)} bytes as {mime_type}")
                else:
                    print(f"  ✗ Could not load image")
            else:
                print(f"  - No image path found")

        conn.commit()
        print("\n✓ Migration completed successfully!")

        # Verify the migration
        cursor.execute(
            "SELECT id, code, image_data IS NOT NULL as has_image FROM lab")
        results = cursor.fetchall()
        print("\nMigration summary:")
        for lab_id, code, has_image in results:
            status = "✓" if has_image else "✗"
            print(f"  {status} {code}")

    except Exception as e:
        print(f"Error during migration: {e}")
        conn.rollback()
        raise
    finally:
        conn.close()


if __name__ == "__main__":
    migrate_database()
