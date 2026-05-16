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
        console.log("Conectando a MySQL local (VM1 - Usuarios)...");
        connection = await mysql.createConnection(config);
        
        console.log("1. Creando base de datos...");
        await connection.query(`CREATE DATABASE IF NOT EXISTS dbUsuarios;`);

        console.log("2. Creando tabla usuarios...");
        await connection.query(`
            USE dbUsuarios;
            CREATE TABLE IF NOT EXISTS usuarios (
                id INT AUTO_INCREMENT PRIMARY KEY,
                nombre VARCHAR(100) NOT NULL,
                email VARCHAR(100) UNIQUE NOT NULL,
                password VARCHAR(100) NOT NULL,
                telefono VARCHAR(20),
                rol VARCHAR(20) DEFAULT 'Cliente'
            );
            
            -- Insertar o actualizar el admin por defecto
            REPLACE INTO usuarios (id, nombre, email, password, rol) 
            VALUES (1, 'Admin', 'admin@restaurante.com', 'admin123', 'admin');
        `);
        console.log("✅ Servidor de Usuarios listo y configurado.");
    } catch (err) {
        console.error("❌ Error en el setup de Usuarios:", err);
    } finally {
        if (connection) await connection.end();
    }
}

setup();
