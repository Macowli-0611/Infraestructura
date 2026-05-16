const UsuarioModel = require('../models/usuarioModel');

const usuarioController = {
    registro: async (req, res) => {
        const { nombre, email, password, telefono, rol } = req.body;
        try {
            await UsuarioModel.create({ nombre, email, password, telefono, rol });
            res.json({ mensaje: '✅ Usuario registrado con éxito en MS-USUARIOS' });
        } catch (err) {
            if (err.code === 'ER_DUP_ENTRY') {
                return res.status(400).json({ error: 'El correo electrónico ya está registrado' });
            }
            res.status(500).json({ error: err.message });
        }
    },

    login: async (req, res) => {
        const { email, password } = req.body;
        console.log(`🔍 Intento de login para: ${email}`);
        try {
            const usuario = await UsuarioModel.findByEmail(email);
            
            if (!usuario) {
                console.log(`❌ Usuario no encontrado: ${email}`);
                return res.status(401).json({ error: 'Usuario no encontrado' });
            }

            if (usuario.password === password) {
                console.log(`✅ Login exitoso: ${email}`);
                const { password: _, ...usuarioSinPass } = usuario;
                res.json({ mensaje: 'Login exitoso', usuario: usuarioSinPass });
            } else {
                console.log(`❌ Contraseña incorrecta para: ${email}`);
                res.status(401).json({ error: 'Credenciales incorrectas' });
            }
        } catch (err) {
            console.error("❌ Error en login:", err.message);
            res.status(500).json({ error: err.message });
        }
    },

    listarUsuarios: async (req, res) => {
        try {
            const usuarios = await UsuarioModel.findAll();
            res.json(usuarios);
        } catch (err) {
            res.status(500).json({ error: err.message });
        }
    },

    obtenerUsuario: async (req, res) => {
        const { id } = req.params;
        try {
            const usuario = await UsuarioModel.findById(id);
            if (!usuario) return res.status(404).json({ error: 'Usuario no encontrado' });
            res.json(usuario);
        } catch (err) {
            res.status(500).json({ error: err.message });
        }
    },

    eliminarUsuario: async (req, res) => {
        const { id } = req.params;
        try {
            await UsuarioModel.delete(id);
            res.json({ mensaje: "Usuario eliminado correctamente" });
        } catch (err) {
            res.status(500).json({ error: err.message });
        }
    }
};

module.exports = usuarioController;
