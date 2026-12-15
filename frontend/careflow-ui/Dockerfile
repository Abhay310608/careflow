FROM node:24-alpine AS build
WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci

COPY . .
# Use same-origin relative URLs so Nginx proxies /api and /hubs to the backend container.
RUN node -e "const fs = require('fs'); fs.writeFileSync('src/environments/environment.ts', 'export const environment = {\n  production: true,\n  apiUrl: \'\'\n};\n');"
RUN npm run build

FROM nginx:1.27-alpine AS runtime
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist/careflow-ui/browser /usr/share/nginx/html
EXPOSE 80
