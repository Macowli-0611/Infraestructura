const express = require('express');
const cors = require('cors');
const morgan = require('morgan');
const usuarioRoutes = require('./routes/usuarioRoutes');

const app = express();

// Configuración de Middlewares
app.use(cors());
app.use(express.json());
app.use(morgan('dev'));

// --- MONTAJE DE RUTAS MVC ---
app.use('/api/usuarios', usuarioRoutes);

const client = require('prom-client');
client.collectDefaultMetrics();

app.get('/health', (req, res) => res.json({ status: 'ok' }));

app.get('/metrics', async (req, res) => {
  res.set('Content-Type', client.register.contentType);
  res.end(await client.register.metrics());
});

// 🌍 PUERTO 3001
const PORT = 3001;
app.listen(PORT, '0.0.0.0', () => {
    console.log(`✅ Microservicio de USUARIOS corriendo en: http://microrestaurante.com:${PORT} [MVC MODE]`);
});