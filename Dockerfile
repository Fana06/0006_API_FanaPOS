FROM node:22-alpine

WORKDIR /app

COPY package*.json ./
RUN npm ci --omit=dev

COPY database ./database
COPY src ./src

EXPOSE 3000

CMD ["sh", "-c", "node database/migrate.js && node src/server.js"]
