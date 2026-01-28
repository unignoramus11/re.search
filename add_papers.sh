#!/bin/bash

# Define colors for output
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
RED='\033[0;31m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

echo -e "${YELLOW}📄 Adding Papers to Database...${NC}"
echo -e "${BLUE}This script adds papers from papers.json WITHOUT clearing the database${NC}"
echo ""

# Check if docker-compose is running
if ! docker-compose ps | grep "Up" > /dev/null; then
    echo -e "${RED}❌ Error: Docker containers are not running.${NC}"
    echo "Please run 'docker-compose up -d' first."
    exit 1
fi

echo -e "🚀 Executing add_papers script inside backend container..."

# Execute the add_papers command
if docker-compose exec backend python3 -m backend.add_papers; then
    echo -e "${GREEN}✅ Papers added successfully!${NC}"
else
    echo -e "${RED}❌ Paper addition failed.${NC}"
    exit 1
fi
