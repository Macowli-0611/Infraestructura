const express = require('express');
const cors = require('cors');
const morgan = require('morgan');
const pedidoRoutes = require('./routes/pedidoRoutes');

const app = express();

// Configuración de Middlewares
app.use(cors());
app.use(express.json());
app.use(morgan('dev'));

// --- MÉTRICAS DE PROMETHEUS ---
const client = require('prom-client');
const httpRequestsTotal = new client.Counter({
  name: 'http_requests_total',
  help: 'Total de peticiones HTTP recibidas',
  labelNames: ['method', 'route', 'status']
});
const httpRequestDuration = new client.Histogram({
  name: 'http_request_duration_seconds',
  help: 'Duracion de las peticiones HTTP en segundos',
  labelNames: ['method', 'route', 'status'],
  buckets: [0.05, 0.1, 0.3, 0.5, 1, 3, 5]
});

app.use((req, res, next) => {
  const start = process.hrtime();
  res.on('finish', () => {
    if (req.path !== '/metrics' && req.path !== '/health') {
      const diff = process.hrtime(start);
      const durationInSeconds = diff[0] + diff[1] / 1e9;
      const labels = {
        method: req.method,
        route: req.route ? req.route.path : req.path,
        status: res.statusCode
      };
      httpRequestsTotal.inc(labels);
      httpRequestDuration.observe(labels, durationInSeconds);
    }
  });
  next();
});

// --- MONTAJE DE RUTAS MVC ---
app.use('/api/pedidos', pedidoRoutes);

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