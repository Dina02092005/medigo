FROM node:22-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
COPY apps/api/package.json apps/api/package.json
COPY apps/web/package.json apps/web/package.json
COPY apps/admin-web/package.json apps/admin-web/package.json
COPY apps/pharmacy-web/package.json apps/pharmacy-web/package.json
COPY apps/customer-web/package.json apps/customer-web/package.json
COPY apps/delivery-web/package.json apps/delivery-web/package.json
COPY apps/customer-mobile/package.json apps/customer-mobile/package.json
COPY apps/delivery-mobile/package.json apps/delivery-mobile/package.json
COPY packages/shared/package.json packages/shared/package.json
COPY packages/dashboard/package.json packages/dashboard/package.json
RUN npm ci
COPY . .
RUN npm run build --workspace @medigo/web --workspace @medigo/admin-web --workspace @medigo/pharmacy-web --workspace @medigo/customer-web --workspace @medigo/delivery-web

FROM nginx:1.27-alpine
COPY apps/web/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/apps/web/dist /usr/share/nginx/html
COPY --from=build /app/apps/admin-web/dist /usr/share/nginx/html/admin
COPY --from=build /app/apps/pharmacy-web/dist /usr/share/nginx/html/pharmacy
COPY --from=build /app/apps/customer-web/dist /usr/share/nginx/html/customer
COPY --from=build /app/apps/delivery-web/dist /usr/share/nginx/html/delivery
EXPOSE 80 443
