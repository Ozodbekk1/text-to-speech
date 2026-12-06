FROM node:22-bookworm-slim

RUN apt-get update && apt-get install -y --no-install-recommends \
    python3 \
    python3-venv \
    python3-pip \
    libsndfile1 \
    espeak-ng \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app

# Install Node dependencies and build NestJS
COPY package*.json ./
RUN npm ci
COPY tsconfig*.json nest-cli.json ./
COPY src ./src
RUN npm run build

# Copy Python worker and install Python TTS dependencies into /app/.venv
COPY python ./python
RUN python3 -m venv /app/.venv \
    && /app/.venv/bin/pip install --no-cache-dir --upgrade pip \
    && /app/.venv/bin/pip install --no-cache-dir \
      torch \
      torchaudio \
      omnivoice \
      soundfile \
      kokoro-onnx \
      onnxruntime \
      num2words \
      transformers \
      huggingface-hub

RUN mkdir -p /app/data /app/audio /app/models

ENV NODE_ENV=production
ENV PORT=3010
ENV DB_PATH=/app/data/tts.db
ENV AUDIO_DIR=/app/audio

EXPOSE 3010

CMD ["node", "dist/main.js"]
