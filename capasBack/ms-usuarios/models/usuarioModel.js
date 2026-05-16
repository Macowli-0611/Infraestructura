const db = require('../db');

const UsuarioModel = {
    findByEmail: async (email) => {
        const [results] = await db.query('SELECT * FROM usuarios WHERE email = ?', [email]);
        return results[0];
    },

    findById: async (id) => {
        const [results] = await db.query('SELECT * FROM usuarios WHERE id = ?', [id]);
        return results[0];
    },

    findAll: async () => {
        // Excluimos otros admins para la vista de gestión
        const [results] = await db.query('SELECT id, nombre, email, rol, telefono FROM usuarios WHERE rol != "admin"');
        return results;
    },

    create: async (data) => {
        const { nombre, email, password, telefono, rol } = data;
        const query = 'INSERT INTO usuarios (nombre, email, password, telefono, rol) VALUES (?, ?, ?, ?, ?)';
        const [results] = await db.query(query, [nombre, email, password, telefono, rol || 'Cliente']);
        return results;
    },

    delete: async (id) => {
        return await db.query('DELETE FROM usuarios WHERE id = ?', [id]);
    }
};

module.exports = UsuarioModel;
