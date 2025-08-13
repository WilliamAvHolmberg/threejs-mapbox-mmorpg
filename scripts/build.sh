#!/bin/bash

# VibeCodeMentor Complete Build Script
# Usage: ./scripts/build.sh
# Builds all Docker images with timestamp versioning

set -e  # Exit on any error

# Color codes for pretty output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
PURPLE='\033[0;35m'
CYAN='\033[0;36m'
NC='\033[0m' # No Color

# Generate timestamp version
TIMESTAMP=$(date +"%Y%m%d_%H%M%S")

echo -e "${CYAN}🔨 VibeCodeMentor Build System${NC}"
echo -e "${CYAN}================================${NC}"
echo -e "${GREEN}📦 Building version: $TIMESTAMP${NC}"
echo ""

# Build API Docker image
echo -e "${BLUE}🔧 Building API (.NET 9) for linux/amd64...${NC}"
docker build --platform linux/amd64 -f ./api/api.Dockerfile \
  -t vibecodementor-api:$TIMESTAMP \
  -t vibecodementor-api:latest \
  . --progress=plain

echo -e "${GREEN}✅ API image built successfully${NC}"
echo ""

# Build PvP Test Client static files first
echo -e "${BLUE}🎮 Building PvP Test Client static files...${NC}"

# Use dotenv-cli to safely load env (handles values with semicolons/spaces)
ENV_FILE=""
if [ -f ".env" ]; then
  ENV_FILE=".env"
elif [ -f ".env.local" ]; then
  ENV_FILE=".env.local"
fi

if [ -n "$ENV_FILE" ]; then
  echo -e "${BLUE}🔑 Loading env from $ENV_FILE for frontend build (via dotenv)...${NC}"
  npx --yes dotenv -e "$ENV_FILE" -- sh -c 'cd game-web && npm run build'
else
  echo -e "${YELLOW}⚠️  No .env or .env.local found in repo root. Building frontend without extra env.${NC}"
  (cd game-web && npm run build)
fi

echo -e "${GREEN}✅ PvP static files built successfully${NC}"
echo ""

# Build Nginx Docker image (includes PvP files)
echo -e "${BLUE}🌐 Building Nginx (Reverse Proxy + PvP Static) for linux/amd64...${NC}"
docker build --platform linux/amd64 -f infrastructure/docker/nginx.Dockerfile \
  -t vibecodementor-nginx:$TIMESTAMP \
  -t vibecodementor-nginx:latest \
  . --progress=plain

echo -e "${GREEN}✅ Nginx image built successfully${NC}"
echo ""

# Display build results
echo -e "${PURPLE}📊 Build Summary:${NC}"
echo -e "${PURPLE}=================${NC}"
echo -e "${GREEN}✅ API:       vibecodementor-api:$TIMESTAMP${NC}"
echo -e "${GREEN}✅ Nginx:     vibecodementor-nginx:$TIMESTAMP (includes PvP static files)${NC}"
echo ""

# Show image sizes
echo -e "${YELLOW}📏 Image Sizes:${NC}"
docker images | grep vibecodementor | grep $TIMESTAMP

echo ""
echo -e "${GREEN}🎉 All images built successfully!${NC}"
echo -e "${BLUE}🚀 Next step: npm run deploy${NC}"

# Save build version for deploy script
echo "$TIMESTAMP" > .build-version
echo -e "${PURPLE}💾 Build version saved to .build-version${NC}" 