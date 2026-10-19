FROM node:22-alpine
RUN apk add --no-cache openssl
WORKDIR /app
COPY package.json package-lock.json* ./
COPY apps/api/package.json apps/api/package.json
COPY apps/web/package.json apps/web/package.json
COPY workers/package.json workers/package.json
COPY packages/shared/package.json packages/shared/package.json
RUN npm install --include=optional --no-package-lock
COPY apps/api apps/api
COPY packages/shared packages/shared
RUN npm run prisma:generate --workspace @medigo/api && npm run build --workspace @medigo/api
ENV NODE_ENV=production
EXPOSE 3000
CMD ["npm","run","start","--workspace","@medigo/api"]
