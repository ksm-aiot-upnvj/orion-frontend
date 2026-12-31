# --- STAGE 1: BUILDER ---
# SEC-19: base image pinned by digest (node:22-alpine).
FROM node:22-alpine@sha256:83d923b3c7447fd998cbada9d918d67f64efc7375a104f4ce681f0e8cd496400 AS builder

WORKDIR /app

# Enable Corepack and pnpm
# Pinned pnpm (was @latest, a moving target for a build tool)
RUN corepack enable && corepack prepare pnpm@10.34.6 --activate

# Copy package manifests, lockfile, and pnpm workspace config (contains allowBuilds for esbuild)
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml* ./

# Install dependencies
RUN pnpm install --frozen-lockfile

# Copy full frontend source code and build
COPY . .

# CFG-02 / SEC-06: bake the backend API base URL into the bundle at build time.
# Pass it with `--build-arg VITE_API_BASE_URL=https://api.example.com/orion/api/v1`
# (or a same-origin path such as /orion/api/v1 when the nginx proxy is enabled).
# vite.config.js fails the build if this is empty, so a localhost fallback can never ship.
ARG VITE_API_BASE_URL
ENV VITE_API_BASE_URL=${VITE_API_BASE_URL}
RUN pnpm run build

# --- STAGE 2: RUNNER (Nginx) ---
# SEC-19: unprivileged runtime image (runs as the non-root `nginx` user, listens on :8080).
# Base image pinned by digest (nginxinc/nginx-unprivileged:alpine).
FROM nginxinc/nginx-unprivileged:alpine@sha256:b5047b9b76845eac124358373c6852377c52e4b05834a47647e955dd91cb8f1e

# Copy compiled assets from builder
COPY --from=builder /app/dist /usr/share/nginx/html

# Copy standalone Nginx configuration
COPY nginx.conf /etc/nginx/conf.d/default.conf

# SEC-19: non-root container cannot bind :80; nginx listens on :8080 (see nginx.conf).
EXPOSE 8080

CMD ["nginx", "-g", "daemon off;"]
