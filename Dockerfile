# ==============================================================================
# Stage 1: Build Frontend (React + Vite + Tailwind)
# ==============================================================================
FROM node:20-alpine AS frontend-builder
WORKDIR /build

COPY frontend/package*.json ./
RUN npm ci

COPY frontend/ ./
RUN npm run build

# ==============================================================================
# Stage 2: Production Python Runtime (FastAPI + Worker)
# ==============================================================================
FROM python:3.12-slim AS runner

# Prevent Python from writing .pyc files and enable unbuffered output
ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PYTHONPATH=/app

WORKDIR /app

# Install minimal runtime system dependencies (curl for healthcheck)
RUN apt-get update && apt-get install -y --no-install-recommends \
    curl \
    && rm -rf /var/lib/apt/lists/*

# Install python dependencies
COPY backend/requirements.txt /app/requirements.txt
RUN pip install --no-cache-dir -r requirements.txt

# Copy backend application code
COPY backend/app /app/app

# Copy built frontend from Stage 1 into backend static directory
COPY --from=frontend-builder /build/dist /app/static

# Create non-root user
RUN useradd -m -u 1000 deployer && \
    chown -R deployer:deployer /app

USER deployer

EXPOSE 8000

# Default CMD is web API; worker overrides this with: python -m app.worker
CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000"]
