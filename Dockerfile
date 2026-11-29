# Pressing — production image (Railway, Render, Fly, any Docker host)
FROM node:22-bookworm-slim

# ffmpeg: generates the sample catalogue on first boot and transcodes artist uploads
RUN apt-get update \
 && apt-get install -y --no-install-recommends ffmpeg \
 && apt-get clean && rm -rf /var/lib/apt/lists/*

WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1

COPY package.json package-lock.json ./
RUN npm ci

COPY . .
RUN npm run build

# DATA_DIR must be a persistent volume: it holds the database and all private files.
ENV NODE_ENV=production DATA_DIR=/data PORT=3000
EXPOSE 3000
CMD ["sh", "scripts/start.sh"]
