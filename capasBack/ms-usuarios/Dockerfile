FROM node:18-alpine
WORKDIR /app

# Copiar dependencias compartidas desde capasBack/
COPY package*.json ./
RUN npm install --production

# Copiar solo el microservicio específico
COPY ms-usuarios/ ./ms-usuarios/

WORKDIR /app/ms-usuarios
EXPOSE 3001
CMD ["node", "index.js"]
