const express = require('express');
const router = express.Router();
const productoController = require('../controllers/productoController');

// Rutas de Productos
router.get('/', productoController.listarProductos);
router.get('/:id', productoController.obtenerProducto);
router.post('/', productoController.crearProducto);
router.put('/:id/disponibilidad', productoController.cambiarDisponibilidad);
router.delete('/:id', productoController.eliminarProducto);

module.exports = router;
