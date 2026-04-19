FROM node:24-slim

RUN apt-get update && apt-get install -y --no-install-recommends \
    git \
    && rm -rf /var/lib/apt/lists/*

# Install Claude Code CLI
RUN npm install -g @anthropic-ai/claude-code

# Create workspace directory
RUN mkdir -p /workspace
WORKDIR /workspace

# Non-root user for safety
RUN useradd -m -s /bin/bash appuser
USER appuser
ENV HOME=/home/appuser

ENTRYPOINT ["claude"]
