const express = require('express');
const cors = require('cors');
const morgan = require('morgan');
const productoRoutes = require('./routes/productoRoutes');

const app = express();

// Configuración de Middlewares
app.use(cors());
app.use(express.json());
app.use(morgan('dev'));

// --- MONTAJE DE RUTAS MVC ---
app.use('/api/productos', productoRoutes);

const client = require('prom-client');
client.collectDefaultMetrics();

app.get('/health', (req, res) => res.json({ status: 'ok' }));

app.get('/metrics', async (req, res) => {
  res.set('Content-Type', client.register.contentType);
  res.end(await client.register.metrics());
});

// 🌍 PUERTO 3002
const PORT = 3002;
app.listen(PORT, '0.0.0.0', () => {
    console.log(`✅ Microservicio de PRODUCTOS corriendo en: http://microrestaurante.com:${PORT} [MVC MODE]`);
});