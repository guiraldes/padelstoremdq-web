FROM node:22-bookworm-slim
WORKDIR /app
RUN corepack enable && corepack prepare pnpm@10.18.0 --activate
# sharp para recortar el fondo de las fotos de portada (fuera del lockfile del proyecto)
RUN mkdir -p /opt/imgtools && cd /opt/imgtools && npm init -y >/dev/null && npm install --omit=dev sharp@0.34.3
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY patches ./patches
RUN CI=1 pnpm install --frozen-lockfile
COPY . .
RUN pnpm build
ENV NODE_ENV=production
ENV PORT=3000
EXPOSE 3000
CMD ["node", "dist/index.js"]
