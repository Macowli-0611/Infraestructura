const mysql2 = require('mysql2/promise');

const pool = mysql2.createPool({
    host: process.env.DB_HOST || 'localhost',
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '0611',
    database: process.env.DB_NAME || 'dbProductos',
    waitForConnections: true,
    connectionLimit: 10,
    queueLimit: 0
});

pool.getConnection()
    .then(connection => {
        console.log("✅ MS-PRODUCTOS: Conexión exitosa a dbProductos");
        connection.release();
    })
    .catch(err => {
        console.error("❌ MS-PRODUCTOS: Error de conexión a la base de datos:", err.message);
    });

module.exports = pool;
