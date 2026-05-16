const db = require('../db');

const ProductoModel = {
    findAll: async () => {
        const [results] = await db.query('SELECT * FROM productos');
        return results;
    },

    findById: async (id) => {
        const [results] = await db.query('SELECT * FROM productos WHERE id = ?', [id]);
        return results[0];
    },

    create: async (data) => {
        const { nombre, precio, descripcion, imagen_url } = data;
        const query = 'INSERT INTO productos (nombre, precio, descripcion, imagen_url, disponible) VALUES (?, ?, ?, ?, 1)';
        const [results] = await db.query(query, [nombre, precio, descripcion, imagen_url]);
        return results;
    },

    updateDisponibilidad: async (id, disponible) => {
        return await db.query('UPDATE productos SET disponible = ? WHERE id = ?', [disponible, id]);
    },

    delete: async (id) => {
        return await db.query('DELETE FROM productos WHERE id = ?', [id]);
    }
};

module.exports = ProductoModel;
