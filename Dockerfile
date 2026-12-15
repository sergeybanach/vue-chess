# --- сборка ---
FROM node:22-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY index.html vite.config.js ./
COPY src ./src
# настройки игры по сети попадают в сборку (берутся из .env через compose.yaml)
ARG VITE_SUPABASE_URL
ARG VITE_SUPABASE_KEY
RUN npm run build

# --- раздача статики ---
FROM nginx:alpine
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist /usr/share/nginx/html
EXPOSE 80
