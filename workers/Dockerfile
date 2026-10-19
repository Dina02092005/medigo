FROM node:22-alpine
WORKDIR /app
COPY package.json package-lock.json* ./
COPY workers/package.json workers/package.json
COPY apps/api/package.json apps/api/package.json
COPY apps/web/package.json apps/web/package.json
COPY packages/shared/package.json packages/shared/package.json
RUN npm install --include=optional --no-package-lock
COPY workers workers
RUN npm run build --workspace @medigo/worker
ENV NODE_ENV=production
CMD ["npm","run","start","--workspace","@medigo/worker"]
