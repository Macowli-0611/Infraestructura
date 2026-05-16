const express = require('express');
const router = express.Router();
const pedidoController = require('../controllers/pedidoController');

// Rutas de Pedidos
router.get('/', pedidoController.listarPedidos);
router.get('/usuario/:id_usuario', pedidoController.historialUsuario);
router.post('/', pedidoController.crearPedido);
router.put('/:id', pedidoController.actualizarEstado);
router.delete('/:id', pedidoController.eliminarPedido);

module.exports = router;
