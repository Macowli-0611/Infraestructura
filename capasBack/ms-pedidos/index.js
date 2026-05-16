const express = require('express');
const cors = require('cors');
const morgan = require('morgan');
const pedidoRoutes = require('./routes/pedidoRoutes');

const app = express();

// Configuración de Middlewares
app.use(cors());
app.use(express.json());
app.use(morgan('dev'));

// --- MONTAJE DE RUTAS MVC ---
app.use('/api/pedidos', pedidoRoutes);

const client = require('prom-client');
client.collectDefaultMetrics();

app.get('/health', (req, res) => res.json({ status: 'ok' }));

app.get('/metrics', async (req, res) => {
  res.set('Content-Type', client.register.contentType);
  res.end(await client.register.metrics());
});

// 🌍 PUERTO 3003
const PORT = 3003;
app.listen(PORT, '0.0.0.0', () => {
    console.log(`✅ Microservicio de PEDIDOS corriendo en: http://microrestaurante.com:${PORT} [MVC MODE]`);
});