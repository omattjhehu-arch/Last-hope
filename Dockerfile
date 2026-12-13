FROM node:20-bookworm-slim

# Install build tools & compile native Stockfish 17 from official source
RUN apt-get update && apt-get install -y --no-install-recommends \
    git g++ make ca-certificates \
    && git clone --depth 1 --branch sf_17 https://github.com/official-stockfish/Stockfish.git /tmp/sf \
    && cd /tmp/sf/src \
    && make -j$(nproc) build ARCH=x86-64-avx2 || make -j$(nproc) build ARCH=x86-64 \
    && cp /tmp/sf/src/stockfish /usr/local/bin/stockfish \
    && chmod +x /usr/local/bin/stockfish \
    && rm -rf /tmp/sf \
    && apt-get purge -y git g++ make && apt-get autoremove -y && rm -rf /var/lib/apt/lists/*

WORKDIR /app
COPY package.json server.js ./
COPY public ./public

ENV PORT=8080
EXPOSE 8080
CMD ["node", "server.js"]
