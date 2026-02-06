# =============================================================================
# Project re.search - Makefile
# =============================================================================
# Comprehensive build, deployment, and management tool
# Run 'make help' for available commands
# =============================================================================

.PHONY: help build up down restart logs shell clean dev prod backup restore \
        backup-versioned backup-cron-install backup-cron-remove status \
        db-shell frontend-shell backend-shell lint test \
        ollama-start ollama-stop ollama-status ollama-pull \
        post-ada-guide add-pinned-column reassign-colors

# -----------------------------------------------------------------------------
# Configuration
# -----------------------------------------------------------------------------
SHELL := /bin/bash
PROJECT_NAME := project-re-search
BACKUP_DIR := db_backups
MAX_BACKUP_VERSIONS := 3

# -----------------------------------------------------------------------------
# OS Detection & Ollama Configuration
# -----------------------------------------------------------------------------
# Detect operating system
UNAME_S := $(shell uname -s)
ifeq ($(UNAME_S),Darwin)
    DETECTED_OS := macos
    # macOS: Use native Ollama for Metal GPU acceleration
    OLLAMA_MODE := native
    OLLAMA_HOST := http://host.docker.internal:11434
    USE_GPU := false
else ifeq ($(UNAME_S),Linux)
    DETECTED_OS := linux
    # Linux: nvidia-smi is REQUIRED for GPU mode
    # If nvidia-smi is not installed, fall back to CPU for everything
    HAS_NVIDIA_SMI := $(shell nvidia-smi > /dev/null 2>&1 && echo yes || echo no)
    HAS_NVIDIA_CONTAINER := $(shell command -v nvidia-container-cli > /dev/null 2>&1 && echo yes || echo no)
    ifeq ($(HAS_NVIDIA_SMI),yes)
        # nvidia-smi works, check for container toolkit
        ifeq ($(HAS_NVIDIA_CONTAINER),yes)
            OLLAMA_MODE := docker-gpu
            OLLAMA_HOST := http://ollama:11434
            USE_GPU := true
        else
            # nvidia-smi works but container toolkit missing - fall back to CPU
            OLLAMA_MODE := docker-cpu
            OLLAMA_HOST := http://ollama:11434
            USE_GPU := false
        endif
    else
        # nvidia-smi not available - full CPU fallback
        OLLAMA_MODE := docker-cpu
        OLLAMA_HOST := http://ollama:11434
        USE_GPU := false
    endif
else
    # Windows (via WSL2/MinGW) or other - default to docker-cpu
    DETECTED_OS := other
    OLLAMA_MODE := docker-cpu
    OLLAMA_HOST := http://ollama:11434
    USE_GPU := false
endif

# Allow override via environment
OLLAMA_MODE := $(or $(OLLAMA_MODE_OVERRIDE),$(OLLAMA_MODE))

# Docker compose files - automatically include GPU overlay if GPU is available
ifeq ($(USE_GPU),true)
    COMPOSE_FILES := -f docker-compose.yml -f docker-compose.gpu.yml
    COMPOSE_FILES_PROD := -f docker-compose.prod.yml -f docker-compose.gpu.yml
else
    COMPOSE_FILES := -f docker-compose.yml
    COMPOSE_FILES_PROD := -f docker-compose.prod.yml
endif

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
	@echo -e "$(WHITE)                    Project re.search - Management Commands$(NC)"
	@echo -e "$(CYAN)=============================================================================$(NC)"
	@echo ""
	@echo -e "$(YELLOW)CONTAINER MANAGEMENT$(NC)"
	@echo -e "  $(GREEN)make build$(NC)                  Build all Docker images"
	@echo -e "  $(GREEN)make up$(NC)                     Start all containers in detached mode"
	@echo -e "  $(GREEN)make down$(NC)                   Stop and remove all containers"
	@echo -e "  $(GREEN)make restart$(NC)                Restart all containers"
	@echo -e "  $(GREEN)make logs$(NC)                   View logs from all containers (follow mode)"
	@echo -e "  $(GREEN)make logs-backend$(NC)           View backend logs only"
	@echo -e "  $(GREEN)make logs-frontend$(NC)          View frontend logs only"
	@echo -e "  $(GREEN)make status$(NC)                 Show container and backup status"
	@echo -e "  $(GREEN)make clean$(NC)                  Remove containers, volumes, and images"
	@echo ""
	@echo -e "$(YELLOW)DEVELOPMENT$(NC)"
	@echo -e "  $(GREEN)make dev$(NC)                    Start development environment"
	@echo -e "  $(GREEN)make dev-build$(NC)              Rebuild and start development environment"
	@echo -e "  $(GREEN)make backend-shell$(NC)          Open shell in backend container"
	@echo -e "  $(GREEN)make frontend-shell$(NC)         Open shell in frontend container"
	@echo -e "  $(GREEN)make db-shell$(NC)               Open SQLite shell for database"
	@echo ""
	@echo -e "$(YELLOW)PRODUCTION$(NC)"
	@echo -e "  $(GREEN)make prod$(NC)                   Start production environment"
	@echo -e "  $(GREEN)make prod-build$(NC)             Rebuild and start production environment"
	@echo -e "  $(GREEN)make prod-build-ip IP=...$(NC)   Rebuild/start prod with specific IP"
	@echo ""
	@echo -e "$(YELLOW)BACKUP & RESTORE$(NC)"
	@echo -e "  $(GREEN)make backup$(NC)                 Create timestamped backup (keeps last $(MAX_BACKUP_VERSIONS))"
	@echo -e "  $(GREEN)make restore$(NC)                Restore from most recent backup"
	@echo -e "  $(GREEN)make restore V=<timestamp>$(NC)  Restore from specific backup"
	@echo -e "  $(GREEN)make backup-status$(NC)          Show backup status and statistics"
	@echo -e "  $(GREEN)make backup-list$(NC)            List all backups"
	@echo ""
	@echo -e "$(YELLOW)CRON JOBS$(NC)"
	@echo -e "  $(GREEN)make cron-install$(NC)           Install daily backup cron job"
	@echo -e "  $(GREEN)make cron-remove$(NC)            Remove backup cron job"
	@echo -e "  $(GREEN)make cron-status$(NC)            Show cron job status"
	@echo ""
	@echo -e "$(YELLOW)UTILITIES$(NC)"
	@echo -e "  $(GREEN)make seed$(NC)                   Seed the database with initial data"
	@echo -e "  $(GREEN)make add-papers$(NC)             Add papers without clearing the database"
	@echo -e "  $(GREEN)make reset-db$(NC)               Reset database (WARNING: destructive)"
	@echo ""
	@echo -e "$(YELLOW)SETUP SCRIPTS$(NC)"
	@echo -e "  $(GREEN)make post-ada-guide$(NC)         Post Ada HPC guide to BeginnerTooltips community"
	@echo -e "  $(GREEN)make add-pinned-column$(NC)      Add pinned_communities column to user table"
	@echo -e "  $(GREEN)make reassign-colors$(NC)        Reassign colors to all communities from palette"
	@echo ""
	@echo -e "$(YELLOW)OLLAMA (AI/LLM)$(NC)"
	@echo -e "  $(GREEN)make ollama-start$(NC)           Start Ollama (auto-detects best mode)"
	@echo -e "  $(GREEN)make ollama-stop$(NC)            Stop Ollama"
	@echo -e "  $(GREEN)make ollama-status$(NC)          Show Ollama status and configuration"
	@echo -e "  $(GREEN)make ollama-pull MODEL=...$(NC)  Pull a model (default: llama3.2)"
	@echo ""
	@echo -e "  $(MAGENTA)Detected:$(NC) OS=$(DETECTED_OS) | GPU=$(USE_GPU) | Ollama=$(OLLAMA_MODE)"
	@echo -e "  $(INFO) GPU requires: nvidia-smi + nvidia-container-cli"
	@echo -e "  $(INFO) Override mode: OLLAMA_MODE_OVERRIDE=native|docker-gpu|docker-cpu"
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

# Auto-detect IP address for network access
detect-ip:
	@./scripts/get-local-ip.sh

up: ollama-ensure
	@echo -e "$(BLUE)$(ARROW) Starting containers...$(NC)"
	@echo -e "$(GREEN)    OS: $(DETECTED_OS) | GPU: $(USE_GPU) | Ollama: $(OLLAMA_MODE)$(NC)"
	@CURRENT_HOST=$$(grep -E "^BACKEND_HOST=" .env 2>/dev/null | cut -d= -f2); \
	if [ "$$CURRENT_HOST" = "auto" ] || [ -z "$$CURRENT_HOST" ]; then \
		DETECTED_IP=$$(./scripts/get-local-ip.sh); \
	else \
		DETECTED_IP=$$CURRENT_HOST; \
	fi; \
	GPU_MODE="$(USE_GPU)"; \
	if [ "$$GPU_MODE" = "true" ]; then \
		if BACKEND_HOST=$$DETECTED_IP OLLAMA_HOST=$(OLLAMA_HOST) docker compose -f docker-compose.yml -f docker-compose.gpu.yml up -d 2>&1; then \
			echo -e "$(GREEN)$(CHECK) Containers started (GPU enabled)$(NC)"; \
		else \
			echo -e "$(YELLOW)$(WARN) GPU mode failed, falling back to CPU...$(NC)"; \
			BACKEND_HOST=$$DETECTED_IP OLLAMA_HOST=$(OLLAMA_HOST) docker compose -f docker-compose.yml up -d; \
			echo -e "$(GREEN)$(CHECK) Containers started (CPU fallback)$(NC)"; \
		fi; \
	else \
		BACKEND_HOST=$$DETECTED_IP OLLAMA_HOST=$(OLLAMA_HOST) docker compose -f docker-compose.yml up -d; \
		echo -e "$(GREEN)$(CHECK) Containers started$(NC)"; \
	fi; \
	echo -e "$(GREEN)    Frontend: http://localhost:3000/re.search | http://$$DETECTED_IP:3000/re.search$(NC)"; \
	echo -e "$(GREEN)    Backend:  http://localhost:3000/re.search/api | http://$$DETECTED_IP:3000/re.search/api$(NC)"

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

logs-nginx:
	@docker compose logs -f nginx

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
dev: ollama-ensure
	@echo -e "$(BLUE)$(ARROW) Starting development environment...$(NC)"
	@echo -e "$(GREEN)    OS: $(DETECTED_OS) | GPU: $(USE_GPU) | Ollama: $(OLLAMA_MODE)$(NC)"
	@CURRENT_HOST=$$(grep -E "^BACKEND_HOST=" .env 2>/dev/null | cut -d= -f2); \
	if [ "$$CURRENT_HOST" = "auto" ] || [ -z "$$CURRENT_HOST" ]; then \
		DETECTED_IP=$$(./scripts/get-local-ip.sh); \
	else \
		DETECTED_IP=$$CURRENT_HOST; \
	fi; \
	GPU_MODE="$(USE_GPU)"; \
	if [ "$$GPU_MODE" = "true" ]; then \
		if BACKEND_HOST=$$DETECTED_IP OLLAMA_HOST=$(OLLAMA_HOST) docker compose -f docker-compose.yml -f docker-compose.gpu.yml up -d 2>&1; then \
			echo -e "$(GREEN)$(CHECK) Development environment ready (GPU enabled)$(NC)"; \
		else \
			echo -e "$(YELLOW)$(WARN) GPU mode failed, falling back to CPU...$(NC)"; \
			BACKEND_HOST=$$DETECTED_IP OLLAMA_HOST=$(OLLAMA_HOST) docker compose -f docker-compose.yml up -d; \
			echo -e "$(GREEN)$(CHECK) Development environment ready (CPU fallback)$(NC)"; \
			GPU_MODE="false (fallback)"; \
		fi; \
	else \
		BACKEND_HOST=$$DETECTED_IP OLLAMA_HOST=$(OLLAMA_HOST) docker compose -f docker-compose.yml up -d; \
		echo -e "$(GREEN)$(CHECK) Development environment ready$(NC)"; \
	fi; \
	echo -e "$(GREEN)    Frontend: http://localhost:3000/re.search | http://$$DETECTED_IP:3000/re.search$(NC)"; \
	echo -e "$(GREEN)    Backend:  http://localhost:3000/re.search/api | http://$$DETECTED_IP:3000/re.search/api$(NC)"; \
	echo -e "$(GREEN)    Ollama:   $(OLLAMA_HOST)$(NC)"

dev-build: ollama-ensure
	@echo -e "$(BLUE)$(ARROW) Building and starting development environment...$(NC)"
	@echo -e "$(GREEN)    OS: $(DETECTED_OS) | GPU: $(USE_GPU) | Ollama: $(OLLAMA_MODE)$(NC)"
	@CURRENT_HOST=$$(grep -E "^BACKEND_HOST=" .env 2>/dev/null | cut -d= -f2); \
	if [ "$$CURRENT_HOST" = "auto" ] || [ -z "$$CURRENT_HOST" ]; then \
		DETECTED_IP=$$(./scripts/get-local-ip.sh); \
	else \
		DETECTED_IP=$$CURRENT_HOST; \
	fi; \
	GPU_MODE="$(USE_GPU)"; \
	if [ "$$GPU_MODE" = "true" ]; then \
		if BACKEND_HOST=$$DETECTED_IP OLLAMA_HOST=$(OLLAMA_HOST) docker compose -f docker-compose.yml -f docker-compose.gpu.yml up -d --build 2>&1; then \
			echo -e "$(GREEN)$(CHECK) Development environment ready (GPU enabled)$(NC)"; \
		else \
			echo -e "$(YELLOW)$(WARN) GPU build failed, falling back to CPU...$(NC)"; \
			BACKEND_HOST=$$DETECTED_IP OLLAMA_HOST=$(OLLAMA_HOST) docker compose -f docker-compose.yml up -d --build; \
			echo -e "$(GREEN)$(CHECK) Development environment ready (CPU fallback)$(NC)"; \
		fi; \
	else \
		BACKEND_HOST=$$DETECTED_IP OLLAMA_HOST=$(OLLAMA_HOST) docker compose -f docker-compose.yml up -d --build; \
		echo -e "$(GREEN)$(CHECK) Development environment ready$(NC)"; \
	fi; \
	echo -e "$(GREEN)    Frontend: http://localhost:3000/re.search | http://$$DETECTED_IP:3000/re.search$(NC)"; \
	echo -e "$(GREEN)    Backend:  http://localhost:3000/re.search/api | http://$$DETECTED_IP:3000/re.search/api$(NC)"; \
	echo -e "$(GREEN)    Ollama:   $(OLLAMA_HOST)$(NC)"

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
prod: ollama-ensure
	@echo -e "$(BLUE)$(ARROW) Starting production environment...$(NC)"
	@echo -e "$(GREEN)    OS: $(DETECTED_OS) | GPU: $(USE_GPU) | Ollama: $(OLLAMA_MODE)$(NC)"
	@CURRENT_HOST=$$(grep -E "^BACKEND_HOST=" .env 2>/dev/null | cut -d= -f2); \
	if [ "$$CURRENT_HOST" = "auto" ] || [ -z "$$CURRENT_HOST" ]; then \
		DETECTED_IP=$$(./scripts/get-local-ip.sh); \
	else \
		DETECTED_IP=$$CURRENT_HOST; \
	fi; \
	GPU_MODE="$(USE_GPU)"; \
	if [ "$$GPU_MODE" = "true" ]; then \
		if BACKEND_HOST=$$DETECTED_IP OLLAMA_HOST=$(OLLAMA_HOST) docker compose -f docker-compose.prod.yml -f docker-compose.gpu.yml up -d 2>&1; then \
			echo -e "$(GREEN)$(CHECK) Production environment started (GPU enabled)$(NC)"; \
		else \
			echo -e "$(YELLOW)$(WARN) GPU mode failed, falling back to CPU...$(NC)"; \
			BACKEND_HOST=$$DETECTED_IP OLLAMA_HOST=$(OLLAMA_HOST) docker compose -f docker-compose.prod.yml up -d; \
			echo -e "$(GREEN)$(CHECK) Production environment started (CPU fallback)$(NC)"; \
		fi; \
	else \
		BACKEND_HOST=$$DETECTED_IP OLLAMA_HOST=$(OLLAMA_HOST) docker compose -f docker-compose.prod.yml up -d; \
		echo -e "$(GREEN)$(CHECK) Production environment started$(NC)"; \
	fi; \
	echo -e "$(GREEN)    Frontend: http://localhost:3000/re.search | http://$$DETECTED_IP:3000/re.search$(NC)"; \
	echo -e "$(GREEN)    Backend:  http://localhost:3000/re.search/api | http://$$DETECTED_IP:3000/re.search/api$(NC)"; \
	echo -e "$(GREEN)    Ollama:   $(OLLAMA_HOST)$(NC)"

prod-build: ollama-ensure
	@echo -e "$(BLUE)$(ARROW) Building and starting production environment...$(NC)"
	@echo -e "$(GREEN)    OS: $(DETECTED_OS) | GPU: $(USE_GPU) | Ollama: $(OLLAMA_MODE)$(NC)"
	@CURRENT_HOST=$$(grep -E "^BACKEND_HOST=" .env 2>/dev/null | cut -d= -f2); \
	if [ "$$CURRENT_HOST" = "auto" ] || [ -z "$$CURRENT_HOST" ]; then \
		DETECTED_IP=$$(./scripts/get-local-ip.sh); \
	else \
		DETECTED_IP=$$CURRENT_HOST; \
	fi; \
	GPU_MODE="$(USE_GPU)"; \
	if [ "$$GPU_MODE" = "true" ]; then \
		if BACKEND_HOST=$$DETECTED_IP OLLAMA_HOST=$(OLLAMA_HOST) docker compose -f docker-compose.prod.yml -f docker-compose.gpu.yml up -d --build 2>&1; then \
			echo -e "$(GREEN)$(CHECK) Production environment ready (GPU enabled)$(NC)"; \
		else \
			echo -e "$(YELLOW)$(WARN) GPU build failed, falling back to CPU...$(NC)"; \
			BACKEND_HOST=$$DETECTED_IP OLLAMA_HOST=$(OLLAMA_HOST) docker compose -f docker-compose.prod.yml up -d --build; \
			echo -e "$(GREEN)$(CHECK) Production environment ready (CPU fallback)$(NC)"; \
		fi; \
	else \
		BACKEND_HOST=$$DETECTED_IP OLLAMA_HOST=$(OLLAMA_HOST) docker compose -f docker-compose.prod.yml up -d --build; \
		echo -e "$(GREEN)$(CHECK) Production environment ready$(NC)"; \
	fi; \
	echo -e "$(GREEN)    Frontend: http://localhost:3000/re.search | http://$$DETECTED_IP:3000/re.search$(NC)"; \
	echo -e "$(GREEN)    Backend:  http://localhost:3000/re.search/api | http://$$DETECTED_IP:3000/re.search/api$(NC)"; \
	echo -e "$(GREEN)    Ollama:   $(OLLAMA_HOST)$(NC)"

prod-build-ip: ollama-ensure
	@if [ -z "$(IP)" ]; then \
		echo -e "$(RED)$(CROSS) Error: IP argument required$(NC)"; \
		echo -e "Usage: make prod-build-ip IP=x.x.x.x"; \
		exit 1; \
	fi
	@echo -e "$(BLUE)$(ARROW) Building production environment for IP: $(IP)...$(NC)"
	@echo -e "$(GREEN)    OS: $(DETECTED_OS) | GPU: $(USE_GPU) | Ollama: $(OLLAMA_MODE)$(NC)"
	@GPU_MODE="$(USE_GPU)"; \
	if [ "$$GPU_MODE" = "true" ]; then \
		if BACKEND_HOST=$(IP) OLLAMA_HOST=$(OLLAMA_HOST) docker compose -f docker-compose.prod.yml -f docker-compose.gpu.yml up -d --build 2>&1; then \
			echo -e "$(GREEN)$(CHECK) Production environment ready (GPU enabled)$(NC)"; \
		else \
			echo -e "$(YELLOW)$(WARN) GPU build failed, falling back to CPU...$(NC)"; \
			BACKEND_HOST=$(IP) OLLAMA_HOST=$(OLLAMA_HOST) docker compose -f docker-compose.prod.yml up -d --build; \
			echo -e "$(GREEN)$(CHECK) Production environment ready (CPU fallback)$(NC)"; \
		fi; \
	else \
		BACKEND_HOST=$(IP) OLLAMA_HOST=$(OLLAMA_HOST) docker compose -f docker-compose.prod.yml up -d --build; \
		echo -e "$(GREEN)$(CHECK) Production environment ready$(NC)"; \
	fi; \
	echo -e "$(GREEN)    Frontend: http://localhost:3000/re.search | http://$(IP):3000/re.search$(NC)"; \
	echo -e "$(GREEN)    Backend:  http://localhost:3000/re.search/api | http://$(IP):3000/re.search/api$(NC)"; \
	echo -e "$(GREEN)    Ollama:   $(OLLAMA_HOST)$(NC)"

# -----------------------------------------------------------------------------
# Backup & Restore
# -----------------------------------------------------------------------------
backup:
	@echo -e "$(BLUE)$(ARROW) Creating backup...$(NC)"
	@mkdir -p $(BACKUP_DIR)
	@TIMESTAMP=$$(date +%Y%m%d_%H%M%S); \
	VERSION_DIR="$(BACKUP_DIR)/backup_$$TIMESTAMP"; \
	mkdir -p "$$VERSION_DIR"; \
	echo -e "$(INFO) Creating backup: $$VERSION_DIR"; \
	if docker volume inspect $(PROJECT_NAME)_sqlite_data > /dev/null 2>&1; then \
			docker run --rm -u $(shell id -u):$(shell id -g) \
			-v $(PROJECT_NAME)_sqlite_data:/source:ro \
			-v "$$(pwd)/$$VERSION_DIR":/backup \
            		alpine sh -c "cp /source/database.db /backup/ && mkdir -p /backup/podcasts && cp -r /source/audio/. /backup/podcasts/ 2>/dev/null || true"; \
	else \
		echo -e "$(YELLOW)$(WARN) No database volume found$(NC)"; \
	fi; \
	if docker volume inspect $(PROJECT_NAME)_generated_reels > /dev/null 2>&1; then \
		mkdir -p "$$VERSION_DIR/reels"; \
			docker run --rm -u $(shell id -u):$(shell id -g) \
			-v $(PROJECT_NAME)_generated_reels:/source:ro \
			-v "$$(pwd)/$$VERSION_DIR/reels":/backup \
			alpine sh -c "cp -r /source/. /backup/ 2>/dev/null || true"; \
	fi; \
	echo -e "$(GREEN)$(CHECK) Backup created: $$VERSION_DIR$(NC)"
	@$(MAKE) -s backup-cleanup

backup-cleanup:
	@echo -e "$(BLUE)$(ARROW) Cleaning old backups (keeping last $(MAX_BACKUP_VERSIONS))...$(NC)"
	@if [ -d "$(BACKUP_DIR)" ]; then \
		cd $(BACKUP_DIR) && \
		ls -dt backup_* 2>/dev/null | tail -n +$$(($(MAX_BACKUP_VERSIONS) + 1)) | xargs rm -rf 2>/dev/null || true; \
	fi
	@echo -e "$(GREEN)$(CHECK) Cleanup complete$(NC)"

restore:
	@echo -e "$(BLUE)$(ARROW) Restoring from backup...$(NC)"
	@if [ -n "$(V)" ]; then \
		RESTORE_DIR="$(BACKUP_DIR)/backup_$(V)"; \
	else \
		RESTORE_DIR=$$(ls -dt $(BACKUP_DIR)/backup_* 2>/dev/null | head -1); \
	fi; \
	if [ -z "$$RESTORE_DIR" ] || [ ! -d "$$RESTORE_DIR" ]; then \
		echo -e "$(RED)$(CROSS) No backup found$(NC)"; \
		exit 1; \
	fi; \
	if [ ! -f "$$RESTORE_DIR/database.db" ]; then \
		echo -e "$(RED)$(CROSS) Invalid backup: $$RESTORE_DIR$(NC)"; \
		exit 1; \
	fi; \
	echo -e "$(INFO) Restoring from: $$RESTORE_DIR"; \
	docker volume create $(PROJECT_NAME)_sqlite_data 2>/dev/null || true; \
	docker run --rm \
		-v "$$(pwd)/$$RESTORE_DIR":/source:ro \
		-v $(PROJECT_NAME)_sqlite_data:/dest \
			alpine sh -c "cp /source/database.db /dest/ && mkdir -p /dest/audio && cp -r /source/podcasts/. /dest/audio/ 2>/dev/null || true"; \
	if [ -d "$$RESTORE_DIR/reels" ]; then \
		docker volume create $(PROJECT_NAME)_generated_reels 2>/dev/null || true; \
		docker run --rm \
			-v "$$(pwd)/$$RESTORE_DIR/reels":/source:ro \
			-v $(PROJECT_NAME)_generated_reels:/dest \
			alpine sh -c "cp -a /source/. /dest/"; \
	fi; \
	echo -e "$(GREEN)$(CHECK) Restore complete$(NC)"

backup-status:
	@LATEST=$$(ls -dt $(BACKUP_DIR)/backup_* 2>/dev/null | head -1); \
	if [ -n "$$LATEST" ] && [ -f "$$LATEST/database.db" ]; then \
		echo ""; \
		echo -e "$(WHITE)Latest Backup: $$(basename $$LATEST)$(NC)"; \
		echo ""; \
		DB_SIZE=$$(du -h "$$LATEST/database.db" | cut -f1); \
		DB_DATE=$$(stat -f "%Sm" -t "%Y-%m-%d %H:%M" "$$LATEST/database.db" 2>/dev/null || stat -c "%y" "$$LATEST/database.db" 2>/dev/null | cut -d'.' -f1); \
		echo -e "$(GREEN)[OK]$(NC) Database: $$DB_SIZE (Modified: $$DB_DATE)"; \
		if command -v sqlite3 > /dev/null 2>&1; then \
			echo "    Records:"; \
			sqlite3 "$$LATEST/database.db" "SELECT '    - Users: ' || COUNT(*) FROM user;" 2>/dev/null || true; \
			sqlite3 "$$LATEST/database.db" "SELECT '    - Posts: ' || COUNT(*) FROM post;" 2>/dev/null || true; \
			sqlite3 "$$LATEST/database.db" "SELECT '    - Reels: ' || COUNT(*) FROM reel;" 2>/dev/null || true; \
			sqlite3 "$$LATEST/database.db" "SELECT '    - Papers: ' || COUNT(*) FROM paper;" 2>/dev/null || true; \
			sqlite3 "$$LATEST/database.db" "SELECT '    - Podcasts: ' || COUNT(*) FROM podcast;" 2>/dev/null || true; \
			sqlite3 "$$LATEST/database.db" "SELECT '    - Communities: ' || COUNT(*) FROM community;" 2>/dev/null || true; \
		fi; \
		echo ""; \
		if [ -d "$$LATEST/reels" ]; then \
			REELS_COUNT=$$(find "$$LATEST/reels" -name "*.mp4" 2>/dev/null | wc -l | tr -d ' '); \
			REELS_SIZE=$$(du -sh "$$LATEST/reels" 2>/dev/null | cut -f1); \
			echo -e "$(GREEN)[OK]$(NC) Reels: $$REELS_COUNT videos ($$REELS_SIZE)"; \
		fi; \
		if [ -d "$$LATEST/podcasts" ]; then \
			PODCAST_COUNT=$$(find "$$LATEST/podcasts" -type f 2>/dev/null | wc -l | tr -d ' '); \
			PODCAST_SIZE=$$(du -sh "$$LATEST/podcasts" 2>/dev/null | cut -f1); \
			echo -e "$(GREEN)[OK]$(NC) Podcasts: $$PODCAST_COUNT files ($$PODCAST_SIZE)"; \
		fi; \
		echo ""; \
	else \
		echo -e "$(YELLOW)$(WARN) No backups found$(NC)"; \
	fi

backup-list:
	@echo ""
	@echo -e "$(WHITE)Backups in db_backups/:$(NC)"
	@echo ""
	@if [ -d "$(BACKUP_DIR)" ]; then \
		FOUND=0; \
		FIRST=1; \
		for dir in $$(ls -dt $(BACKUP_DIR)/backup_* 2>/dev/null); do \
			if [ -f "$$dir/database.db" ]; then \
				SIZE=$$(du -sh "$$dir" 2>/dev/null | cut -f1); \
				NAME=$$(basename "$$dir"); \
				if [ "$$FIRST" = "1" ]; then \
					echo -e "  $(GREEN)[LATEST]$(NC) $$NAME ($$SIZE)"; \
					FIRST=0; \
				else \
					echo -e "  $(CYAN)[OK]$(NC)     $$NAME ($$SIZE)"; \
				fi; \
				FOUND=1; \
			fi; \
		done; \
		if [ "$$FOUND" = "0" ]; then \
			echo -e "  $(YELLOW)$(WARN) No backups found$(NC)"; \
		else \
			COUNT=$$(ls -d $(BACKUP_DIR)/backup_* 2>/dev/null | wc -l | tr -d ' '); \
			echo ""; \
			echo -e "  Total: $$COUNT backup(s) (max: $(MAX_BACKUP_VERSIONS))"; \
			echo -e "  $(INFO) Restore latest: make restore"; \
			echo -e "  $(INFO) Restore specific: make restore V=YYYYMMDD_HHMMSS"; \
		fi; \
	else \
		echo -e "  $(YELLOW)$(WARN) No backups found$(NC)"; \
	fi
	@echo ""

# -----------------------------------------------------------------------------
# Cron Jobs
# -----------------------------------------------------------------------------
CRON_SCHEDULE := 0 2 * * *
CRON_CMD := cd $(shell pwd) && make backup >> $(shell pwd)/$(BACKUP_DIR)/cron.log 2>&1
CRON_MARKER := \# project-re-search-backup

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
	@./scripts/seed.sh

add-papers:
	@./scripts/add_papers.sh

reset-db:
	@echo -e "$(RED)$(WARN) This will delete all data in the database$(NC)"
	@read -p "Are you sure? [y/N] " confirm && [ "$$confirm" = "y" ] || exit 1
	@echo -e "$(BLUE)$(ARROW) Resetting database...$(NC)"
	@docker compose exec backend rm -f /data/database.db
	@docker compose restart backend
	@echo -e "$(GREEN)$(CHECK) Database reset complete$(NC)"

post-ada-guide:
	@echo -e "$(BLUE)$(ARROW) Posting Ada HPC guide to community...$(NC)"
	@docker compose exec backend python -m backend.post_ada_guide
	@echo -e "$(GREEN)$(CHECK) Ada guide posted$(NC)"

add-pinned-column:
	@echo -e "$(BLUE)$(ARROW) Adding pinned_communities column to user table...$(NC)"
	@docker compose exec backend python -m backend.add_pinned_communities_column
	@echo -e "$(GREEN)$(CHECK) Database migration complete$(NC)"

reassign-colors:
	@echo -e "$(BLUE)$(ARROW) Reassigning colors to all communities...$(NC)"
	@docker compose exec backend python -m backend.reassign_community_colors
	@echo -e "$(GREEN)$(CHECK) Community colors reassigned$(NC)"

# -----------------------------------------------------------------------------
# Ollama Management (AI/LLM)
# -----------------------------------------------------------------------------
# Ensure Ollama is running (called automatically by up, prod, etc.)
ollama-ensure:
ifeq ($(OLLAMA_MODE),native)
	@echo -e "$(BLUE)$(ARROW) Checking native Ollama...$(NC)"
	@if ! pgrep -x "ollama" > /dev/null 2>&1 && ! curl -s http://localhost:11434/api/version > /dev/null 2>&1; then \
		echo -e "$(YELLOW)$(WARN) Ollama is not running$(NC)"; \
		echo -e "$(INFO) Starting Ollama in background..."; \
		if command -v ollama > /dev/null 2>&1; then \
			ollama serve > /dev/null 2>&1 & \
			sleep 2; \
			echo -e "$(GREEN)$(CHECK) Ollama started$(NC)"; \
		else \
			echo -e "$(RED)$(CROSS) Ollama not installed. Install via: brew install ollama$(NC)"; \
			echo -e "$(INFO) Or override with: OLLAMA_MODE_OVERRIDE=docker-cpu make up"; \
		fi; \
	else \
		echo -e "$(GREEN)$(CHECK) Ollama is running$(NC)"; \
	fi
else ifeq ($(OLLAMA_MODE),docker-gpu)
	@echo -e "$(BLUE)$(ARROW) Starting Ollama (Docker with GPU)...$(NC)"
	@docker network create project-re-search_default 2>/dev/null || true
	@if docker compose -p re-search-ollama -f docker-compose.ollama-gpu.yml up -d 2>&1; then \
		echo -e "$(GREEN)$(CHECK) Ollama container started with GPU support$(NC)"; \
	else \
		echo -e "$(YELLOW)$(WARN) GPU mode failed, falling back to CPU mode...$(NC)"; \
		docker compose -p re-search-ollama -f docker-compose.ollama-cpu.yml up -d; \
		echo -e "$(GREEN)$(CHECK) Ollama container started (CPU fallback)$(NC)"; \
	fi
else
	@echo -e "$(BLUE)$(ARROW) Starting Ollama (Docker CPU-only)...$(NC)"
	@docker network create project-re-search_default 2>/dev/null || true
	@docker compose -p re-search-ollama -f docker-compose.ollama-cpu.yml up -d
	@echo -e "$(GREEN)$(CHECK) Ollama container started (CPU mode)$(NC)"
endif

# Manually start Ollama
ollama-start:
	@echo -e "$(BLUE)$(ARROW) Starting Ollama...$(NC)"
	@echo -e "$(INFO) Detected OS: $(DETECTED_OS) | Mode: $(OLLAMA_MODE)"
ifeq ($(OLLAMA_MODE),native)
	@if command -v ollama > /dev/null 2>&1; then \
		if ! pgrep -x "ollama" > /dev/null 2>&1; then \
			echo -e "$(INFO) Starting native Ollama..."; \
			ollama serve > /dev/null 2>&1 & \
			sleep 2; \
			echo -e "$(GREEN)$(CHECK) Ollama started$(NC)"; \
		else \
			echo -e "$(GREEN)$(CHECK) Ollama is already running$(NC)"; \
		fi; \
	else \
		echo -e "$(RED)$(CROSS) Ollama not installed$(NC)"; \
		echo -e "$(INFO) Install via: brew install ollama"; \
	fi
else ifeq ($(OLLAMA_MODE),docker-gpu)
	@docker compose -p re-search-ollama -f docker-compose.ollama-gpu.yml up -d
	@echo -e "$(GREEN)$(CHECK) Ollama started with GPU support$(NC)"
else
	@docker compose -p re-search-ollama -f docker-compose.ollama-cpu.yml up -d
	@echo -e "$(GREEN)$(CHECK) Ollama started (CPU mode)$(NC)"
endif

# Stop Ollama
ollama-stop:
	@echo -e "$(BLUE)$(ARROW) Stopping Ollama...$(NC)"
ifeq ($(OLLAMA_MODE),native)
	@pkill -x ollama 2>/dev/null || true
	@echo -e "$(GREEN)$(CHECK) Ollama stopped$(NC)"
else
	@docker compose -p re-search-ollama -f docker-compose.ollama-gpu.yml down 2>/dev/null || true
	@docker compose -p re-search-ollama -f docker-compose.ollama-cpu.yml down 2>/dev/null || true
	@echo -e "$(GREEN)$(CHECK) Ollama container stopped$(NC)"
endif

# Show Ollama status
ollama-status:
	@echo ""
	@echo -e "$(CYAN)=============================================================================$(NC)"
	@echo -e "$(WHITE)                          Ollama Status$(NC)"
	@echo -e "$(CYAN)=============================================================================$(NC)"
	@echo ""
	@echo -e "$(WHITE)Configuration:$(NC)"
	@echo -e "  Detected OS:   $(DETECTED_OS)"
	@echo -e "  Ollama Mode:   $(OLLAMA_MODE)"
	@echo -e "  Ollama Host:   $(OLLAMA_HOST)"
	@echo ""
	@echo -e "$(WHITE)Status:$(NC)"
ifeq ($(OLLAMA_MODE),native)
	@if pgrep -x "ollama" > /dev/null 2>&1 || curl -s http://localhost:11434/api/version > /dev/null 2>&1; then \
		echo -e "  $(GREEN)[OK]$(NC) Ollama is running"; \
		VERSION=$$(curl -s http://localhost:11434/api/version 2>/dev/null | grep -o '"version":"[^"]*"' | cut -d'"' -f4); \
		if [ -n "$$VERSION" ]; then echo -e "  Version: $$VERSION"; fi; \
	else \
		echo -e "  $(YELLOW)[STOPPED]$(NC) Ollama is not running"; \
	fi
else
	@if docker ps --format '{{.Names}}' | grep -q "ollama"; then \
		echo -e "  $(GREEN)[OK]$(NC) Ollama container is running"; \
		docker ps --filter "name=ollama" --format "  Container: {{.Names}} ({{.Status}})"; \
	else \
		echo -e "  $(YELLOW)[STOPPED]$(NC) Ollama container is not running"; \
	fi
endif
	@echo ""
	@echo -e "$(WHITE)Available Models:$(NC)"
ifeq ($(OLLAMA_MODE),native)
	@if curl -s http://localhost:11434/api/tags > /dev/null 2>&1; then \
		MODELS=$$(curl -s http://localhost:11434/api/tags 2>/dev/null | grep -o '"name":"[^"]*"' | cut -d'"' -f4); \
		if [ -n "$$MODELS" ]; then \
			echo "$$MODELS" | while read model; do echo -e "  - $$model"; done; \
		else \
			echo -e "  $(YELLOW)No models installed$(NC)"; \
			echo -e "  $(INFO) Run: make ollama-pull MODEL=llama3.2"; \
		fi; \
	else \
		echo -e "  $(YELLOW)Cannot connect to Ollama$(NC)"; \
	fi
else
	@if curl -s $(OLLAMA_HOST)/api/tags > /dev/null 2>&1; then \
		MODELS=$$(curl -s $(OLLAMA_HOST)/api/tags 2>/dev/null | grep -o '"name":"[^"]*"' | cut -d'"' -f4); \
		if [ -n "$$MODELS" ]; then \
			echo "$$MODELS" | while read model; do echo -e "  - $$model"; done; \
		else \
			echo -e "  $(YELLOW)No models installed$(NC)"; \
			echo -e "  $(INFO) Run: make ollama-pull MODEL=llama3.2"; \
		fi; \
	else \
		echo -e "  $(YELLOW)Cannot connect to Ollama$(NC)"; \
	fi
endif
	@echo ""

# Pull an Ollama model
MODEL ?= llama3.2
ollama-pull:
	@echo -e "$(BLUE)$(ARROW) Pulling model: $(MODEL)...$(NC)"
ifeq ($(OLLAMA_MODE),native)
	@if command -v ollama > /dev/null 2>&1; then \
		ollama pull $(MODEL); \
	else \
		echo -e "$(RED)$(CROSS) Ollama not installed$(NC)"; \
	fi
else
	@docker exec -it $$(docker ps -q --filter "name=ollama" | head -1) ollama pull $(MODEL) 2>/dev/null || \
		echo -e "$(RED)$(CROSS) Ollama container not running. Run 'make ollama-start' first$(NC)"
endif

# -----------------------------------------------------------------------------
# Default
# -----------------------------------------------------------------------------
.DEFAULT_GOAL := help
