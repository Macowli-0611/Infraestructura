FROM node:18-alpine
WORKDIR /app

# Copiar dependencias compartidas desde capasBack/
COPY package*.json ./
RUN npm install --production

# Copiar solo el microservicio específico
COPY ms-pedidos/ ./ms-pedidos/

WORKDIR /app/ms-pedidos
EXPOSE 3003
CMD ["node", "index.js"]
