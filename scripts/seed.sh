#!/bin/bash

# Database Seeding Script for Project re.search
# Run from project root: ./scripts/seed.sh

set -e

# Colors
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
RED='\033[0;31m'
BLUE='\033[0;34m'
NC='\033[0m'

# Change to project root directory
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$(dirname "$SCRIPT_DIR")"

echo -e "${YELLOW}[WARN] Starting Database Seeding Process...${NC}"
echo -e "${YELLOW}[WARN] This will RESET the database and drop all existing data!${NC}"
echo "Waiting 3 seconds before starting... (Press Ctrl+C to cancel)"
sleep 3

# Check if containers are running
if ! docker compose ps 2>/dev/null | grep -q "Up"; then
    echo -e "${RED}[FAIL] Docker containers are not running.${NC}"
    echo "Please run 'make up' or 'docker compose up -d' first."
    exit 1
fi

echo -e "${BLUE}[INFO] Executing seed script inside backend container...${NC}"

# Execute the seed command
if docker compose exec backend python3 -m backend.seed; then
    echo -e "${GREEN}[OK] Database seeding completed successfully!${NC}"
    echo ""
    echo -e "${BLUE}Default Login Credentials:${NC}"
    echo -e "   Admin:   username: admin    password: iiitsux123"
    echo -e "   Student: username: student  password: student123"
    echo -e "   Faculty: username: faculty  password: faculty123"
else
    echo -e "${RED}[FAIL] Database seeding failed.${NC}"
    exit 1
fi
