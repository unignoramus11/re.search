# =============================================================================
# Frontend Dockerfile - Optimized Multi-Stage Build
# =============================================================================
# Works on: macOS, Linux, Windows
# Stages: base (deps) → dev (development) → builder → runner (production)
# =============================================================================

# -----------------------------------------------------------------------------
# Base Stage: Install dependencies (cached layer)
# -----------------------------------------------------------------------------
FROM node:20-alpine AS base
WORKDIR /app
COPY package*.json ./
RUN npm ci

# -----------------------------------------------------------------------------
# Development Stage: Inherits cached deps from base
# -----------------------------------------------------------------------------
FROM base AS dev
ENV NODE_ENV=development
# node_modules already present from base stage
# Source code mounted as volume in docker-compose
CMD ["npm", "run", "dev"]

# -----------------------------------------------------------------------------
# Builder Stage: Production build
# -----------------------------------------------------------------------------
FROM base AS builder
COPY . .
ENV NEXT_TELEMETRY_DISABLED=1

# Accept base path as build argument (e.g., /re.search)
ARG NEXT_PUBLIC_BASE_PATH
ENV NEXT_PUBLIC_BASE_PATH=$NEXT_PUBLIC_BASE_PATH

# Accept app URL as build argument (e.g., https://irel.iiit.ac.in/re.search)
ARG NEXT_PUBLIC_APP_URL
ENV NEXT_PUBLIC_APP_URL=$NEXT_PUBLIC_APP_URL

RUN npm run build

# -----------------------------------------------------------------------------
# Production Stage: Minimal runtime image
# -----------------------------------------------------------------------------
FROM node:20-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1

# Create non-root user for security
RUN addgroup --system --gid 1001 nodejs \
    && adduser --system --uid 1001 nextjs

# Set up .next directory with correct permissions
RUN mkdir .next && chown nextjs:nodejs .next

# Copy only necessary files from builder
COPY --from=builder /app/public ./public
COPY --from=builder --chown=nextjs:nodejs /app/.next ./.next
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/package.json ./package.json

# Copy config file to ensure basePath is respected at runtime
COPY --from=builder /app/next.config.ts ./next.config.ts

USER nextjs
EXPOSE 3000
ENV PORT=3000

CMD ["npm", "start"]
