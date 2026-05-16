const ProductoModel = require('../models/productoModel');

const productoController = {
    listarProductos: async (req, res) => {
        try {
            const productos = await ProductoModel.findAll();
            res.json(productos);
        } catch (err) {
            res.status(500).json({ error: err.message });
        }
    },

    obtenerProducto: async (req, res) => {
        const { id } = req.params;
        try {
            const producto = await ProductoModel.findById(id);
            if (!producto) return res.status(404).json({ error: 'Producto no encontrado' });
            res.json(producto);
        } catch (err) {
            res.status(500).json({ error: err.message });
        }
    },

    crearProducto: async (req, res) => {
        const { nombre, precio, descripcion, imagen_url } = req.body;
        try {
            const result = await ProductoModel.create({ nombre, precio, descripcion, imagen_url });
            res.json({ mensaje: '✅ Plato creado con éxito en MS-PRODUCTOS', id: result.insertId });
        } catch (err) {
            res.status(500).json({ error: err.message });
        }
    },

    cambiarDisponibilidad: async (req, res) => {
        const { id } = req.params;
        const { disponible } = req.body;
        try {
            await ProductoModel.updateDisponibilidad(id, disponible);
            res.json({ mensaje: 'Disponibilidad actualizada desde MS-PRODUCTOS' });
        } catch (err) {
            res.status(500).json({ error: err.message });
        }
    },

    eliminarProducto: async (req, res) => {
        const { id } = req.params;
        try {
            await ProductoModel.delete(id);
            res.json({ mensaje: "Plato eliminado correctamente" });
        } catch (err) {
            res.status(500).json({ error: err.message });
        }
    }
};

module.exports = productoController;
