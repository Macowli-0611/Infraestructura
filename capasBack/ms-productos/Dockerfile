FROM node:18-alpine
WORKDIR /app

# Copiar dependencias compartidas desde capasBack/
COPY package*.json ./
RUN npm install --production

# Copiar solo el microservicio específico
COPY ms-productos/ ./ms-productos/

WORKDIR /app/ms-productos
EXPOSE 3002
CMD ["node", "index.js"]
