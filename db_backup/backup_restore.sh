#!/bin/bash

# Backup and Restore Script for Project Hadron
# This script manages database and generated content backups

set -e

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_DIR="$(dirname "$SCRIPT_DIR")"
BACKUP_DIR="$SCRIPT_DIR"
REELS_BACKUP_DIR="$SCRIPT_DIR/reels"

# Docker volume names (update these if your project name changes)
SQLITE_VOLUME="project-hadron_sqlite_data"
REELS_VOLUME="project-hadron_generated_reels"

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

print_status() {
    echo -e "${GREEN}[✓]${NC} $1"
}

print_warning() {
    echo -e "${YELLOW}[!]${NC} $1"
}

print_error() {
    echo -e "${RED}[✗]${NC} $1"
}

backup_database() {
    echo "Backing up database and podcasts..."
    
    if ! docker volume inspect "$SQLITE_VOLUME" > /dev/null 2>&1; then
        print_error "Volume $SQLITE_VOLUME does not exist!"
        exit 1
    fi
    
    mkdir -p "$BACKUP_DIR/podcasts"
    
    # Copy database file
    docker run --rm \
        -v "$SQLITE_VOLUME":/source:ro \
        -v "$BACKUP_DIR":/backup \
        alpine sh -c "cp /source/database.db /backup/"
    
    # Copy audio folder as podcasts
    docker run --rm \
        -v "$SQLITE_VOLUME":/source:ro \
        -v "$BACKUP_DIR/podcasts":/backup \
        alpine sh -c "cp -a /source/audio/. /backup/ 2>/dev/null || true"
    
    print_status "Database and podcasts backed up to $BACKUP_DIR"
}

backup_reels() {
    echo "Backing up generated reels..."
    
    if ! docker volume inspect "$REELS_VOLUME" > /dev/null 2>&1; then
        print_warning "Volume $REELS_VOLUME does not exist, skipping reels backup"
        return
    fi
    
    mkdir -p "$REELS_BACKUP_DIR"
    docker run --rm \
        -v "$REELS_VOLUME":/source:ro \
        -v "$REELS_BACKUP_DIR":/backup \
        alpine sh -c "cp -a /source/. /backup/"
    
    print_status "Reels backed up to $REELS_BACKUP_DIR"
}

restore_database() {
    echo "Restoring database and podcasts..."
    
    if [ ! -f "$BACKUP_DIR/database.db" ]; then
        print_error "No database backup found at $BACKUP_DIR/database.db"
        exit 1
    fi
    
    # Create volume if it doesn't exist
    docker volume create "$SQLITE_VOLUME" 2>/dev/null || true
    
    # Copy database file
    docker run --rm \
        -v "$BACKUP_DIR":/source:ro \
        -v "$SQLITE_VOLUME":/dest \
        alpine sh -c "cp /source/database.db /dest/"
    
    # Copy podcasts folder as audio
    if [ -d "$BACKUP_DIR/podcasts" ]; then
        docker run --rm \
            -v "$BACKUP_DIR/podcasts":/source:ro \
            -v "$SQLITE_VOLUME":/dest \
            alpine sh -c "mkdir -p /dest/audio && cp -a /source/. /dest/audio/"
        print_status "Database and podcasts restored from $BACKUP_DIR"
    else
        print_status "Database restored from $BACKUP_DIR"
        print_warning "No podcasts folder found, skipping podcasts restore"
    fi
}

restore_reels() {
    echo "Restoring generated reels..."
    
    if [ ! -d "$REELS_BACKUP_DIR" ] || [ -z "$(ls -A "$REELS_BACKUP_DIR" 2>/dev/null)" ]; then
        print_warning "No reels backup found at $REELS_BACKUP_DIR, skipping"
        return
    fi
    
    # Create volume if it doesn't exist
    docker volume create "$REELS_VOLUME" 2>/dev/null || true
    
    docker run --rm \
        -v "$REELS_BACKUP_DIR":/source:ro \
        -v "$REELS_VOLUME":/dest \
        alpine sh -c "cp -a /source/. /dest/"
    
    print_status "Reels restored from $REELS_BACKUP_DIR"
}

show_status() {
    echo "Backup Status:"
    echo ""
    
    if [ -f "$BACKUP_DIR/database.db" ]; then
        DB_SIZE=$(du -h "$BACKUP_DIR/database.db" | cut -f1)
        DB_DATE=$(stat -f "%Sm" -t "%Y-%m-%d %H:%M" "$BACKUP_DIR/database.db" 2>/dev/null || stat -c "%y" "$BACKUP_DIR/database.db" 2>/dev/null | cut -d'.' -f1)
        print_status "Database: $DB_SIZE (Last modified: $DB_DATE)"
        
        # Show record counts
        if command -v sqlite3 &> /dev/null; then
            echo "   Records:"
            sqlite3 "$BACKUP_DIR/database.db" "SELECT '   - Users: ' || COUNT(*) FROM user;" 2>/dev/null || true
            sqlite3 "$BACKUP_DIR/database.db" "SELECT '   - Posts: ' || COUNT(*) FROM post;" 2>/dev/null || true
            sqlite3 "$BACKUP_DIR/database.db" "SELECT '   - Reels: ' || COUNT(*) FROM reel;" 2>/dev/null || true
            sqlite3 "$BACKUP_DIR/database.db" "SELECT '   - Papers: ' || COUNT(*) FROM paper;" 2>/dev/null || true
            sqlite3 "$BACKUP_DIR/database.db" "SELECT '   - Podcasts: ' || COUNT(*) FROM podcast;" 2>/dev/null || true
            sqlite3 "$BACKUP_DIR/database.db" "SELECT '   - Communities: ' || COUNT(*) FROM community;" 2>/dev/null || true
        fi
    else
        print_warning "No database backup found"
    fi
    
    echo ""
    
    if [ -d "$REELS_BACKUP_DIR" ]; then
        REELS_COUNT=$(find "$REELS_BACKUP_DIR" -name "*.mp4" 2>/dev/null | wc -l | tr -d ' ')
        REELS_SIZE=$(du -sh "$REELS_BACKUP_DIR" 2>/dev/null | cut -f1)
        print_status "Reels: $REELS_COUNT videos ($REELS_SIZE total)"
    else
        print_warning "No reels backup found"
    fi
    
    if [ -d "$BACKUP_DIR/podcasts" ]; then
        AUDIO_COUNT=$(find "$BACKUP_DIR/podcasts" -type f 2>/dev/null | wc -l | tr -d ' ')
        AUDIO_SIZE=$(du -sh "$BACKUP_DIR/podcasts" 2>/dev/null | cut -f1)
        print_status "Podcast files: $AUDIO_COUNT files ($AUDIO_SIZE total)"
    fi
}

usage() {
    echo "Usage: $0 <command>"
    echo ""
    echo "Commands:"
    echo "  backup       Backup database and reels from Docker volumes"
    echo "  backup-db    Backup only the database"
    echo "  backup-reels Backup only the generated reels"
    echo "  restore      Restore database and reels to Docker volumes"
    echo "  restore-db   Restore only the database"
    echo "  restore-reels Restore only the generated reels"
    echo "  status       Show backup status and statistics"
    echo "  help         Show this help message"
    echo ""
    echo "Examples:"
    echo "  $0 backup    # Create a full backup"
    echo "  $0 restore   # Restore from backup (run before docker compose up)"
    echo "  $0 status    # Check what's in the backup"
}

case "${1:-}" in
    backup)
        backup_database
        backup_reels
        echo ""
        print_status "Full backup complete!"
        ;;
    backup-db)
        backup_database
        ;;
    backup-reels)
        backup_reels
        ;;
    restore)
        restore_database
        restore_reels
        echo ""
        print_status "Full restore complete! You can now run 'docker compose up -d'"
        ;;
    restore-db)
        restore_database
        ;;
    restore-reels)
        restore_reels
        ;;
    status)
        show_status
        ;;
    help|--help|-h)
        usage
        ;;
    *)
        usage
        exit 1
        ;;
esac
