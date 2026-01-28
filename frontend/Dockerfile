FROM node:20-alpine AS base
WORKDIR /app
COPY package*.json ./
RUN npm ci

# Development Stage
FROM node:20-alpine AS dev
WORKDIR /app
ENV NODE_ENV=development
# Copy package files for npm install at runtime
COPY package*.json ./
CMD ["npm", "run", "dev"]

# Builder Stage
FROM base AS builder
COPY . .
# Disable telemetry during build
ENV NEXT_TELEMETRY_DISABLED 1

# Accept API URL as build argument
ARG NEXT_PUBLIC_API_URL
ENV NEXT_PUBLIC_API_URL=$NEXT_PUBLIC_API_URL
RUN npm run build

# Production Stage
FROM node:20-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED 1

RUN addgroup --system --gid 1001 nodejs
RUN adduser --system --uid 1001 nextjs

# Set the correct permission for prerender cache
RUN mkdir .next
RUN chown nextjs:nodejs .next

# Automatically leverage output traces to reduce image size
# https://nextjs.org/docs/advanced-features/output-file-tracing
# We need to copy 'public' and '.next/static' folders.
# Note: This assumes "output": "standalone" is in next.config.ts/js. 
# We should verify next.config.ts has this or just copy the whole .next if standalone isn't set.
# For simplicity and reliability without modifying next.config.ts immediately, 
# let's just use 'npm start' which is standard for many Next.js deployments unless optimized.

# BUT, 'npm start' requires source files or a proper build to be present.
# The standard Next.js Dockerfile usually uses standalone mode.
# Let's start with a standard build that runs 'npm start'.

COPY --from=builder /app/public ./public
COPY --from=builder --chown=nextjs:nodejs /app/.next ./.next
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/package.json ./package.json

USER nextjs

EXPOSE 3000

ENV PORT 3000

CMD ["npm", "start"]
