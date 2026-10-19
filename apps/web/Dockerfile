FROM node:22-alpine AS build
WORKDIR /app
ARG VITE_API_URL=/api
ENV VITE_API_URL=$VITE_API_URL
COPY package.json package-lock.json* ./
COPY apps/web/package.json apps/web/package.json
COPY apps/api/package.json apps/api/package.json
COPY workers/package.json workers/package.json
COPY packages/shared/package.json packages/shared/package.json
# The checked-in lockfile was generated on Windows and lacks Linux native
# optional packages. Resolve optional dependencies for this Linux build target.
RUN npm install --include=optional --no-package-lock
COPY apps/web apps/web
COPY packages/shared packages/shared
RUN npm run build --workspace @medigo/web
FROM nginx:1.27-alpine
COPY apps/web/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/apps/web/dist /usr/share/nginx/html
EXPOSE 80
