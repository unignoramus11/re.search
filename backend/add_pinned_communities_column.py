"""
Add pinned_communities column to user table
Run: docker compose exec backend python -m backend.add_pinned_communities_column
"""

import sqlite3
import os

def add_pinned_communities_column():
    """Add pinned_communities column to user table"""
    
    db_path = os.environ.get("SQLITE_DB_PATH", "/data/database.db")
    
    print(f"Connecting to database: {db_path}")
    
    try:
        conn = sqlite3.connect(db_path)
        cursor = conn.cursor()
        
        # Check if column already exists
        cursor.execute("PRAGMA table_info(user)")
        columns = [col[1] for col in cursor.fetchall()]
        
        if "pinned_communities" in columns:
            print("✅ Column 'pinned_communities' already exists")
            conn.close()
            return
        
        # Add the column
        print("Adding 'pinned_communities' column to user table...")
        cursor.execute("""
            ALTER TABLE user 
            ADD COLUMN pinned_communities TEXT DEFAULT '[]'
        """)
        
        conn.commit()
        print("✅ Successfully added 'pinned_communities' column")
        
        conn.close()
        
    except Exception as e:
        print(f"❌ Error: {e}")
        raise


if __name__ == "__main__":
    print("=" * 60)
    print("🔧 Database Migration: Add pinned_communities column")
    print("=" * 60)
    add_pinned_communities_column()
    print("=" * 60)
