const axios = require('axios');
const PedidoModel = require('../models/pedidoModel');

const MS_USUARIOS_URL = process.env.MS_USUARIOS_URL || 'http://ms-usuarios-service:3001';
const MS_PRODUCTOS_URL = process.env.MS_PRODUCTOS_URL || 'http://ms-productos-service:3002';

const pedidoController = {
    listarPedidos: async (req, res) => {
        try {
            const pedidos = await PedidoModel.findAll();

            const pedidosEnriquecidos = await Promise.all(
                pedidos.map(async (pedido) => {
                    // Obtener nombre del cliente vía Microservicio Usuarios
                    let nombre_cliente = 'No encontrado';
                    try {
                        const { data: usuario } = await axios.get(`${MS_USUARIOS_URL}/api/usuarios/${pedido.id_usuario}`);
                        nombre_cliente = usuario.nombre;
                    } catch (err) { }
                    pedido.cliente = nombre_cliente;

                    // Obtener detalles del pedido
                    const detalles = await PedidoModel.findDetallesByPedido(pedido.id);
                    
                    // Enriquecer cada detalle con el nombre del producto vía Microservicio Productos
                    const detallesEnriquecidos = await Promise.all(
                        detalles.map(async (detalle) => {
                            let nombre_producto = 'Desconocido';
                            try {
                                const { data: producto } = await axios.get(`${MS_PRODUCTOS_URL}/api/productos/${detalle.id_producto}`);
                                nombre_producto = producto.nombre;
                            } catch (err) {}
                            return { ...detalle, nombre_producto };
                        })
                    );
                    
                    pedido.detalles = detallesEnriquecidos;
                    return pedido;
                })
            );

            res.json(pedidosEnriquecidos);
        } catch (err) {
            res.status(500).json({ error: err.message });
        }
    },

    historialUsuario: async (req, res) => {
        const { id_usuario } = req.params;
        try {
            const pedidosUsuario = await PedidoModel.findByUsuario(id_usuario);

            const pedidosEnriquecidos = await Promise.all(
                pedidosUsuario.map(async (pedido) => {
                    const detalles = await PedidoModel.findDetallesByPedido(pedido.id);
                    
                    const detallesEnriquecidos = await Promise.all(
                        detalles.map(async (detalle) => {
                            let nombre_producto = 'Desconocido';
                            try {
                                const { data: producto } = await axios.get(`${MS_PRODUCTOS_URL}/api/productos/${detalle.id_producto}`);
                                nombre_producto = producto.nombre;
                            } catch (err) {}
                            return { ...detalle, nombre_producto };
                        })
                    );
                    
                    pedido.detalles = detallesEnriquecidos;
                    return pedido;
                })
            );

            res.json(pedidosEnriquecidos);
        } catch (err) {
            res.status(500).json({ error: err.message });
        }
    },

    crearPedido: async (req, res) => {
        const { id_usuario, total, productos } = req.body;
        try {
            // 1. Validar que el usuario existe vía REST
            await axios.get(`${MS_USUARIOS_URL}/api/usuarios/${id_usuario}`);

            // 2. Insertar cabecera del pedido
            const id_pedido = await PedidoModel.create(id_usuario, total);

            // 3. Por cada producto, validar y guardar detalle
            if (productos && productos.length > 0) {
                for (const item of productos) {
                    // Validar producto y traer su precio vía REST
                    const { data: producto } = await axios.get(`${MS_PRODUCTOS_URL}/api/productos/${item.id_producto}`);
                    
                    await PedidoModel.createDetalle(id_pedido, item.id_producto, item.cantidad, producto.precio);
                }
            }

            res.status(201).json({ mensaje: 'Pedido creado exitosamente', id_pedido });
        } catch (err) {
            if(err.response && err.response.status === 404) {
                 return res.status(404).json({ error: 'Usuario o producto no existe (validación REST fallida)' });
            }
            res.status(500).json({ error: err.message });
        }
    },

    actualizarEstado: async (req, res) => {
        const { id } = req.params;
        const { estado } = req.body;
        try {
            await PedidoModel.updateEstado(id, estado);
            res.json({ mensaje: 'Estado actualizado correctamente' });
        } catch (err) {
            res.status(500).json({ error: err.message });
        }
    },

    eliminarPedido: async (req, res) => {
        const { id } = req.params;
        try {
            await PedidoModel.delete(id);
            res.json({ mensaje: 'Pedido eliminado correctamente' });
        } catch (err) {
            res.status(500).json({ error: err.message });
        }
    }
};

module.exports = pedidoController;
