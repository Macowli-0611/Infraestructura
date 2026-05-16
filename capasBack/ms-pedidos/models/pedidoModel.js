const db = require('../db');

const PedidoModel = {
    findAll: async () => {
        const [results] = await db.query('SELECT * FROM pedidos ORDER BY fecha DESC');
        return results;
    },

    findByUsuario: async (id_usuario) => {
        const [results] = await db.query('SELECT * FROM pedidos WHERE id_usuario = ? ORDER BY fecha DESC', [id_usuario]);
        return results;
    },

    findDetallesByPedido: async (id_pedido) => {
        const [results] = await db.query('SELECT * FROM pedido_detalles WHERE id_pedido = ?', [id_pedido]);
        return results;
    },

    create: async (id_usuario, total) => {
        const [result] = await db.query(
            'INSERT INTO pedidos (id_usuario, total, estado) VALUES (?, ?, ?)',
            [id_usuario, total, 'Pendiente']
        );
        return result.insertId;
    },

    createDetalle: async (id_pedido, id_producto, cantidad, precio_unitario) => {
        return await db.query(
            'INSERT INTO pedido_detalles (id_pedido, id_producto, cantidad, precio_unitario) VALUES (?, ?, ?, ?)',
            [id_pedido, id_producto, cantidad, precio_unitario]
        );
    },

    updateEstado: async (id, estado) => {
        return await db.query('UPDATE pedidos SET estado = ? WHERE id = ?', [estado, id]);
    },

    delete: async (id) => {
        // Borramos primero los detalles (por integridad) y luego la cabecera
        await db.query('DELETE FROM pedido_detalles WHERE id_pedido = ?', [id]);
        return await db.query('DELETE FROM pedidos WHERE id = ?', [id]);
    }
};

module.exports = PedidoModel;
