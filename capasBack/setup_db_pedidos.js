const mysql = require('mysql2/promise');
const config = {
    host: 'localhost',
    user: 'root',
    password: '0611',
    multipleStatements: true
};

async function setup() {
    let connection;
    try {
        console.log("Conectando a MySQL local (VM3 - Pedidos)...");
        connection = await mysql.createConnection(config);
        
        console.log("1. Creando base de datos...");
        await connection.query(`CREATE DATABASE IF NOT EXISTS dbPedidos;`);

        console.log("2. Creando tablas para dbPedidos...");
        await connection.query(`
            USE dbPedidos;
            CREATE TABLE IF NOT EXISTS pedidos (
              id INT AUTO_INCREMENT PRIMARY KEY,
              id_usuario INT,
              total DECIMAL(10,2),
              estado ENUM('Pendiente', 'En preparación', 'Listo', 'Entregado', 'Cancelado'),
              fecha TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            );
            CREATE TABLE IF NOT EXISTS pedido_detalles (
              id INT AUTO_INCREMENT PRIMARY KEY,
              id_pedido INT,
              id_producto INT,
              cantidad INT,
              precio_unitario DECIMAL(10,2)
            );
        `);
        console.log("✅ Servidor de Pedidos listo y configurado.");
    } catch (err) {
        console.error("❌ Error en el setup de Pedidos:", err);
    } finally {
        if (connection) await connection.end();
    }
}

setup();
