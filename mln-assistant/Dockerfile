FROM node:22-bookworm-slim
ENV NODE_ENV=production
# Fontes para os gráficos (Chart.js) renderizarem textos
RUN apt-get update && apt-get install -y --no-install-recommends fonts-dejavu-core fontconfig ca-certificates && rm -rf /var/lib/apt/lists/*
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev
COPY src ./src
COPY scripts ./scripts
USER node
CMD ["node", "src/index.js"]
