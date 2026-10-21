FROM node:22-alpine
WORKDIR /app
COPY package.json package-lock.json ./
COPY apps/api/package.json apps/api/package.json
COPY apps/web/package.json apps/web/package.json
COPY apps/admin-web/package.json apps/admin-web/package.json
COPY apps/pharmacy-web/package.json apps/pharmacy-web/package.json
COPY apps/customer-mobile/package.json apps/customer-mobile/package.json
COPY apps/delivery-mobile/package.json apps/delivery-mobile/package.json
COPY packages/shared/package.json packages/shared/package.json
COPY packages/dashboard/package.json packages/dashboard/package.json
RUN npm ci
COPY . .
RUN npm run db:generate && npm run build
RUN mkdir -p /var/medigo/uploads && chown -R node:node /var/medigo/uploads
USER node
ENV NODE_ENV=production
CMD ["npm", "run", "start", "--workspace", "@medigo/api"]
