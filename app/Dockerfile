FROM node:22.22.3-alpine AS frontend
WORKDIR /front
COPY frontend/package.json frontend/package-lock.json ./
RUN npm ci
COPY frontend/ ./
RUN npm run build

FROM node:22.22.3-alpine
WORKDIR /app
ENV NODE_ENV=production
COPY backend/package.json backend/package-lock.json ./
RUN npm ci --omit=dev && chown -R node:node /app
COPY --chown=node:node backend/src ./src
COPY --chown=node:node --from=frontend /front/dist ./public
ENV PORT=8080
EXPOSE 8080
USER node
CMD ["node", "src/index.js"]
