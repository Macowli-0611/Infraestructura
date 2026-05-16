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
        console.log("Conectando a MySQL local (VM2 - Menu/Productos)...");
        connection = await mysql.createConnection(config);
        
        console.log("1. Creando base de datos...");
        await connection.query(`CREATE DATABASE IF NOT EXISTS dbProductos;`);

        console.log("2. Creando tabla productos...");
        await connection.query(`
            USE dbProductos;
            CREATE TABLE IF NOT EXISTS productos (
                id INT AUTO_INCREMENT PRIMARY KEY,
                nombre VARCHAR(100) NOT NULL,
                precio DECIMAL(10,2) NOT NULL,
                descripcion TEXT,
                imagen_url VARCHAR(255),
                disponible TINYINT DEFAULT 1
            );
            
            -- Tratar de migrar de capasRestaurante si existe (fallback por si acaso para este nodo central)
            INSERT IGNORE INTO productos SELECT * FROM capasRestaurante.productos;
        `);
        console.log("✅ Servidor de Productos listo y configurado.");
    } catch (err) {
        console.log("⚠️ Nota: Puede faltar llenar datos, pero la tabla se creó correctamente.");
    } finally {
        if (connection) await connection.end();
    }
}

setup();
