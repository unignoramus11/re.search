# =============================================================================
# Project Hadron - Makefile
# =============================================================================
# Comprehensive build, deployment, and management tool
# Run 'make help' for available commands
# =============================================================================

.PHONY: help build up down restart logs shell clean dev prod backup restore \
        backup-versioned backup-cron-install backup-cron-remove status \
        db-shell frontend-shell backend-shell lint test

# -----------------------------------------------------------------------------
# Configuration
# -----------------------------------------------------------------------------
SHELL := /bin/bash
PROJECT_NAME := project-hadron
BACKUP_DIR := db_backup
BACKUP_VERSIONS_DIR := db_backup/versions
MAX_BACKUP_VERSIONS := 10

# Colors
RED := \033[0;31m
GREEN := \033[0;32m
YELLOW := \033[1;33m
BLUE := \033[0;34m
MAGENTA := \033[0;35m
CYAN := \033[0;36m
WHITE := \033[1;37m
NC := \033[0m

# Symbols
CHECK := [OK]
CROSS := [FAIL]
ARROW := -->
INFO := [INFO]
WARN := [WARN]

# -----------------------------------------------------------------------------
# Help
# -----------------------------------------------------------------------------
help:
	@echo ""
	@echo -e "$(CYAN)=============================================================================$(NC)"
	@echo -e "$(WHITE)                    Project Hadron - Management Commands$(NC)"
	@echo -e "$(CYAN)=============================================================================$(NC)"
	@echo ""
	@echo -e "$(YELLOW)CONTAINER MANAGEMENT$(NC)"
	@echo -e "  $(GREEN)make build$(NC)              Build all Docker images"
	@echo -e "  $(GREEN)make up$(NC)                 Start all containers in detached mode"
	@echo -e "  $(GREEN)make down$(NC)               Stop and remove all containers"
	@echo -e "  $(GREEN)make restart$(NC)            Restart all containers"
	@echo -e "  $(GREEN)make logs$(NC)               View logs from all containers (follow mode)"
	@echo -e "  $(GREEN)make logs-backend$(NC)       View backend logs only"
	@echo -e "  $(GREEN)make logs-frontend$(NC)      View frontend logs only"
	@echo -e "  $(GREEN)make status$(NC)             Show container and backup status"
	@echo -e "  $(GREEN)make clean$(NC)              Remove containers, volumes, and images"
	@echo ""
	@echo -e "$(YELLOW)DEVELOPMENT$(NC)"
	@echo -e "  $(GREEN)make dev$(NC)                Start development environment"
	@echo -e "  $(GREEN)make dev-build$(NC)          Rebuild and start development environment"
	@echo -e "  $(GREEN)make backend-shell$(NC)      Open shell in backend container"
	@echo -e "  $(GREEN)make frontend-shell$(NC)     Open shell in frontend container"
	@echo -e "  $(GREEN)make db-shell$(NC)           Open SQLite shell for database"
	@echo ""
	@echo -e "$(YELLOW)PRODUCTION$(NC)"
	@echo -e "  $(GREEN)make prod$(NC)               Start production environment"
	@echo -e "  $(GREEN)make prod-build$(NC)         Rebuild and start production environment"
	@echo ""
	@echo -e "$(YELLOW)BACKUP & RESTORE$(NC)"
	@echo -e "  $(GREEN)make backup$(NC)             Create backup of database and media"
	@echo -e "  $(GREEN)make backup-versioned$(NC)   Create timestamped backup (keeps last $(MAX_BACKUP_VERSIONS))"
	@echo -e "  $(GREEN)make restore$(NC)            Restore from latest backup"
	@echo -e "  $(GREEN)make backup-status$(NC)      Show backup status and statistics"
	@echo -e "  $(GREEN)make backup-list$(NC)        List all versioned backups"
	@echo ""
	@echo -e "$(YELLOW)CRON JOBS$(NC)"
	@echo -e "  $(GREEN)make cron-install$(NC)       Install daily backup cron job"
	@echo -e "  $(GREEN)make cron-remove$(NC)        Remove backup cron job"
	@echo -e "  $(GREEN)make cron-status$(NC)        Show cron job status"
	@echo ""
	@echo -e "$(YELLOW)UTILITIES$(NC)"
	@echo -e "  $(GREEN)make seed$(NC)               Seed the database with initial data"
	@echo -e "  $(GREEN)make reset-db$(NC)           Reset database (WARNING: destructive)"
	@echo ""
	@echo -e "$(CYAN)=============================================================================$(NC)"
	@echo ""

# -----------------------------------------------------------------------------
# Container Management
# -----------------------------------------------------------------------------
build:
	@echo -e "$(BLUE)$(ARROW) Building Docker images...$(NC)"
	@docker compose build
	@echo -e "$(GREEN)$(CHECK) Build complete$(NC)"

up:
	@echo -e "$(BLUE)$(ARROW) Starting containers...$(NC)"
	@docker compose up -d
	@echo -e "$(GREEN)$(CHECK) Containers started$(NC)"
	@echo -e "$(INFO) Backend:  http://localhost:8000"
	@echo -e "$(INFO) Frontend: http://localhost:3000"

down:
	@echo -e "$(BLUE)$(ARROW) Stopping containers...$(NC)"
	@docker compose down
	@echo -e "$(GREEN)$(CHECK) Containers stopped$(NC)"

restart: down up

logs:
	@docker compose logs -f

logs-backend:
	@docker compose logs -f backend

logs-frontend:
	@docker compose logs -f frontend

status:
	@echo ""
	@echo -e "$(CYAN)=============================================================================$(NC)"
	@echo -e "$(WHITE)                         Container Status$(NC)"
	@echo -e "$(CYAN)=============================================================================$(NC)"
	@echo ""
	@docker compose ps --format "table {{.Name}}\t{{.Status}}\t{{.Ports}}" 2>/dev/null || echo -e "$(YELLOW)$(WARN) No containers running$(NC)"
	@echo ""
	@echo -e "$(CYAN)=============================================================================$(NC)"
	@echo -e "$(WHITE)                          Backup Status$(NC)"
	@echo -e "$(CYAN)=============================================================================$(NC)"
	@echo ""
	@$(MAKE) -s backup-status
	@echo ""

clean:
	@echo -e "$(RED)$(WARN) This will remove all containers, volumes, and images for this project$(NC)"
	@read -p "Are you sure? [y/N] " confirm && [ "$$confirm" = "y" ] || exit 1
	@echo -e "$(BLUE)$(ARROW) Cleaning up...$(NC)"
	@docker compose down -v --rmi local 2>/dev/null || true
	@echo -e "$(GREEN)$(CHECK) Cleanup complete$(NC)"

# -----------------------------------------------------------------------------
# Development
# -----------------------------------------------------------------------------
dev: up
	@echo -e "$(GREEN)$(CHECK) Development environment ready$(NC)"

dev-build: build up
	@echo -e "$(GREEN)$(CHECK) Development environment rebuilt and started$(NC)"

backend-shell:
	@echo -e "$(BLUE)$(ARROW) Opening backend shell...$(NC)"
	@docker compose exec backend /bin/bash || docker compose exec backend /bin/sh

frontend-shell:
	@echo -e "$(BLUE)$(ARROW) Opening frontend shell...$(NC)"
	@docker compose exec frontend /bin/sh

db-shell:
	@echo -e "$(BLUE)$(ARROW) Opening database shell...$(NC)"
	@docker compose exec backend sqlite3 /data/database.db

# -----------------------------------------------------------------------------
# Production
# -----------------------------------------------------------------------------
prod:
	@echo -e "$(BLUE)$(ARROW) Starting production environment...$(NC)"
	@docker compose -f docker-compose.prod.yml up -d
	@echo -e "$(GREEN)$(CHECK) Production environment started$(NC)"

prod-build:
	@echo -e "$(BLUE)$(ARROW) Building and starting production environment...$(NC)"
	@docker compose -f docker-compose.prod.yml up -d --build
	@echo -e "$(GREEN)$(CHECK) Production environment ready$(NC)"

# -----------------------------------------------------------------------------
# Backup & Restore
# -----------------------------------------------------------------------------
backup:
	@echo -e "$(BLUE)$(ARROW) Creating backup...$(NC)"
	@./$(BACKUP_DIR)/backup_restore.sh backup
	@echo -e "$(GREEN)$(CHECK) Backup complete$(NC)"

backup-versioned:
	@echo -e "$(BLUE)$(ARROW) Creating versioned backup...$(NC)"
	@mkdir -p $(BACKUP_VERSIONS_DIR)
	@TIMESTAMP=$$(date +%Y%m%d_%H%M%S); \
	VERSION_DIR="$(BACKUP_VERSIONS_DIR)/backup_$$TIMESTAMP"; \
	mkdir -p "$$VERSION_DIR"; \
	echo -e "$(INFO) Creating backup in $$VERSION_DIR"; \
	if docker volume inspect $(PROJECT_NAME)_sqlite_data > /dev/null 2>&1; then \
		docker run --rm \
			-v $(PROJECT_NAME)_sqlite_data:/source:ro \
			-v "$$(pwd)/$$VERSION_DIR":/backup \
			alpine sh -c "cp /source/database.db /backup/ && mkdir -p /backup/podcasts && cp -a /source/audio/. /backup/podcasts/ 2>/dev/null || true"; \
	fi; \
	if docker volume inspect $(PROJECT_NAME)_generated_reels > /dev/null 2>&1; then \
		mkdir -p "$$VERSION_DIR/reels"; \
		docker run --rm \
			-v $(PROJECT_NAME)_generated_reels:/source:ro \
			-v "$$(pwd)/$$VERSION_DIR/reels":/backup \
			alpine sh -c "cp -a /source/. /backup/"; \
	fi; \
	echo -e "$(GREEN)$(CHECK) Versioned backup created: $$VERSION_DIR$(NC)"
	@$(MAKE) -s backup-cleanup

backup-cleanup:
	@echo -e "$(BLUE)$(ARROW) Cleaning old backups (keeping last $(MAX_BACKUP_VERSIONS))...$(NC)"
	@if [ -d "$(BACKUP_VERSIONS_DIR)" ]; then \
		cd $(BACKUP_VERSIONS_DIR) && \
		ls -dt backup_* 2>/dev/null | tail -n +$$(($(MAX_BACKUP_VERSIONS) + 1)) | xargs rm -rf 2>/dev/null || true; \
	fi
	@echo -e "$(GREEN)$(CHECK) Cleanup complete$(NC)"

restore:
	@echo -e "$(BLUE)$(ARROW) Restoring from backup...$(NC)"
	@./$(BACKUP_DIR)/backup_restore.sh restore
	@echo -e "$(GREEN)$(CHECK) Restore complete$(NC)"

backup-status:
	@./$(BACKUP_DIR)/backup_restore.sh status

backup-list:
	@echo ""
	@echo -e "$(WHITE)Versioned Backups:$(NC)"
	@echo ""
	@if [ -d "$(BACKUP_VERSIONS_DIR)" ]; then \
		for dir in $$(ls -dt $(BACKUP_VERSIONS_DIR)/backup_* 2>/dev/null); do \
			if [ -f "$$dir/database.db" ]; then \
				SIZE=$$(du -sh "$$dir" 2>/dev/null | cut -f1); \
				DATE=$$(basename "$$dir" | sed 's/backup_//' | sed 's/_/ /'); \
				echo -e "  $(GREEN)[OK]$(NC) $$dir ($$SIZE)"; \
			fi; \
		done; \
		COUNT=$$(ls -d $(BACKUP_VERSIONS_DIR)/backup_* 2>/dev/null | wc -l | tr -d ' '); \
		echo ""; \
		echo -e "  Total: $$COUNT backup(s)"; \
	else \
		echo -e "  $(YELLOW)$(WARN) No versioned backups found$(NC)"; \
	fi
	@echo ""

# -----------------------------------------------------------------------------
# Cron Jobs
# -----------------------------------------------------------------------------
CRON_SCHEDULE := 0 2 * * *
CRON_CMD := cd $(shell pwd) && make backup-versioned >> $(shell pwd)/$(BACKUP_DIR)/cron.log 2>&1
CRON_MARKER := \# project-hadron-backup

cron-install:
	@echo -e "$(BLUE)$(ARROW) Installing backup cron job...$(NC)"
	@(crontab -l 2>/dev/null | grep -v "$(CRON_MARKER)"; \
		echo "$(CRON_SCHEDULE) $(CRON_CMD) $(CRON_MARKER)") | crontab -
	@echo -e "$(GREEN)$(CHECK) Cron job installed$(NC)"
	@echo -e "$(INFO) Schedule: Daily at 2:00 AM"
	@echo -e "$(INFO) Log file: $(BACKUP_DIR)/cron.log"

cron-remove:
	@echo -e "$(BLUE)$(ARROW) Removing backup cron job...$(NC)"
	@crontab -l 2>/dev/null | grep -v "$(CRON_MARKER)" | crontab - || true
	@echo -e "$(GREEN)$(CHECK) Cron job removed$(NC)"

cron-status:
	@echo ""
	@echo -e "$(WHITE)Cron Job Status:$(NC)"
	@echo ""
	@if crontab -l 2>/dev/null | grep -q "$(CRON_MARKER)"; then \
		echo -e "  $(GREEN)[OK]$(NC) Backup cron job is installed"; \
		echo -e "  $(INFO) Schedule: $(CRON_SCHEDULE) (Daily at 2:00 AM)"; \
		if [ -f "$(BACKUP_DIR)/cron.log" ]; then \
			echo -e "  $(INFO) Last run:"; \
			tail -3 $(BACKUP_DIR)/cron.log 2>/dev/null | sed 's/^/       /'; \
		fi; \
	else \
		echo -e "  $(YELLOW)$(WARN) Backup cron job is NOT installed$(NC)"; \
		echo -e "  $(INFO) Run 'make cron-install' to enable automatic backups"; \
	fi
	@echo ""

# -----------------------------------------------------------------------------
# Utilities
# -----------------------------------------------------------------------------
seed:
	@echo -e "$(BLUE)$(ARROW) Seeding database...$(NC)"
	@docker compose exec backend python -m backend.seed
	@echo -e "$(GREEN)$(CHECK) Database seeded$(NC)"

reset-db:
	@echo -e "$(RED)$(WARN) This will delete all data in the database$(NC)"
	@read -p "Are you sure? [y/N] " confirm && [ "$$confirm" = "y" ] || exit 1
	@echo -e "$(BLUE)$(ARROW) Resetting database...$(NC)"
	@docker compose exec backend rm -f /data/database.db
	@docker compose restart backend
	@echo -e "$(GREEN)$(CHECK) Database reset complete$(NC)"

# -----------------------------------------------------------------------------
# Default
# -----------------------------------------------------------------------------
.DEFAULT_GOAL := help
