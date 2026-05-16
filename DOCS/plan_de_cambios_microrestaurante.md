# Plan de Cambios Mínimos — MicroRestaurante

---

## 📦 CAMBIOS EN CÓDIGO

---

### CAMBIO 1

- **Archivo:** `ms-usuarios/db.js` *(crear si no existe)*
- **Ubicación:** Raíz del microservicio ms-usuarios
- **ANTES:** `capasBack/db.js` apuntando a `capasRestaurante` (compartido)
- **DESPUÉS:**

```js
const mysql2 = require('mysql2');
const pool = mysql2.createPool({
  host: 'localhost',
  user: 'root',
  password: 'tu_password',
  database: 'dbUsuarios'
});
module.exports = pool;
```

- **Por qué:** Cada microservicio requiere su propia conexión a su propia BD.

---

### CAMBIO 2

- **Archivo:** `ms-productos/db.js` *(crear si no existe)*
- **Ubicación:** Raíz del microservicio ms-productos
- **ANTES:** Usaba `capasBack/db.js` compartido
- **DESPUÉS:**

```js
const mysql2 = require('mysql2');
const pool = mysql2.createPool({
  host: 'localhost',
  user: 'root',
  password: 'tu_password',
  database: 'dbProductos'
});
module.exports = pool;
```

- **Por qué:** Encapsulación de conexión exclusiva para ms-productos.

---

### CAMBIO 3

- **Archivo:** `ms-pedidos/db.js` *(crear si no existe)*
- **Ubicación:** Raíz del microservicio ms-pedidos
- **ANTES:** Usaba `capasBack/db.js` compartido
- **DESPUÉS:**

```js
const mysql2 = require('mysql2');
const pool = mysql2.createPool({
  host: 'localhost',
  user: 'root',
  password: 'tu_password',
  database: 'dbPedidos'
});
module.exports = pool;
```

- **Por qué:** ms-pedidos necesita su propia conexión a dbPedidos.

---

### CAMBIO 4

- **Archivo:** `ms-usuarios/index.js`
- **Ubicación:** Bloque de rutas — agregar al final de las rutas existentes
- **ANTES:** No existe endpoint `GET /:id`
- **DESPUÉS — agregar este bloque:**

```js
app.get('/api/usuarios/:id', (req, res) => {
  const { id } = req.params;
  pool.query('SELECT * FROM usuarios WHERE id = ?', [id], (err, results) => {
    if (err) return res.status(500).json({ error: err.message });
    if (results.length === 0) return res.status(404).json({ error: 'Usuario no encontrado' });
    res.json(results[0]);
  });
});
```

- **Por qué:** ms-pedidos necesita consultar datos del usuario vía REST al crear un pedido.

---

### CAMBIO 5

- **Archivo:** `ms-productos/index.js`
- **Ubicación:** Bloque de rutas — agregar al final de las rutas existentes
- **ANTES:** No existe endpoint `GET /:id`
- **DESPUÉS — agregar este bloque:**

```js
app.get('/api/productos/:id', (req, res) => {
  const { id } = req.params;
  pool.query('SELECT * FROM productos WHERE id = ?', [id], (err, results) => {
    if (err) return res.status(500).json({ error: err.message });
    if (results.length === 0) return res.status(404).json({ error: 'Producto no encontrado' });
    res.json(results[0]);
  });
});
```

- **Por qué:** ms-pedidos necesita consultar precio y datos del producto vía REST al registrar cada ítem.

---

### CAMBIO 6

- **Archivo:** `ms-pedidos/index.js`
- **Ubicación:** Parte superior del archivo, bloque de imports/requires
- **ANTES:**

```js
const express = require('express');
// (no hay axios)
```

- **DESPUÉS — agregar la línea de axios:**

```js
const express = require('express');
const axios = require('axios');
```

- **Por qué:** ms-pedidos necesita axios para hacer peticiones HTTP a ms-usuarios y ms-productos.

---

### CAMBIO 7

- **Archivo:** `ms-pedidos/index.js`
- **Ubicación:** Ruta `POST /api/pedidos` — reemplazar el cuerpo del handler
- **ANTES:** Query con JOIN directo a tablas de usuarios y productos en la misma BD
- **DESPUÉS:**

```js
app.post('/api/pedidos', async (req, res) => {
  const { id_usuario, total, productos } = req.body;
  try {
    // 1. Validar que el usuario existe
    await axios.get(`http://localhost:3001/api/usuarios/${id_usuario}`);

    // 2. Insertar cabecera del pedido
    const [result] = await pool.promise().query(
      'INSERT INTO pedidos (id_usuario, total, estado) VALUES (?, ?, ?)',
      [id_usuario, total, 'Pendiente']
    );
    const id_pedido = result.insertId;

    // 3. Por cada producto, validar y guardar detalle
    for (const item of productos) {
      const { data: producto } = await axios.get(`http://localhost:3002/api/productos/${item.id_producto}`);
      await pool.promise().query(
        'INSERT INTO pedido_detalles (id_pedido, id_producto, cantidad, precio_unitario) VALUES (?, ?, ?, ?)',
        [id_pedido, item.id_producto, item.cantidad, producto.precio]
      );
    }

    res.status(201).json({ mensaje: 'Pedido creado', id_pedido });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});
```

- **Por qué:** Reemplaza el JOIN inter-base que ya no es posible. La validación y el enriquecimiento se hacen vía REST.

---

### CAMBIO 8

- **Archivo:** `ms-pedidos/index.js`
- **Ubicación:** Ruta `GET /api/pedidos` — reemplazar el cuerpo del handler
- **ANTES:** Query con `LEFT JOIN usuarios` en la misma BD centralizada
- **DESPUÉS:**

```js
app.get('/api/pedidos', async (req, res) => {
  try {
    const [pedidos] = await pool.promise().query('SELECT * FROM pedidos');
    const pedidosEnriquecidos = await Promise.all(
      pedidos.map(async (pedido) => {
        try {
          const { data: usuario } = await axios.get(`http://localhost:3001/api/usuarios/${pedido.id_usuario}`);
          return { ...pedido, nombre_cliente: usuario.nombre };
        } catch {
          return { ...pedido, nombre_cliente: 'No encontrado' };
        }
      })
    );
    res.json(pedidosEnriquecidos);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});
```

- **Por qué:** Reemplaza el `LEFT JOIN` original. El nombre del cliente se obtiene llamando a ms-usuarios por cada pedido.

---

### CAMBIO 9

- **Archivo:** `ms-pedidos/index.js` / `ms-usuarios/index.js` / `ms-productos/index.js`
- **Ubicación:** Import de db.js al inicio de cada archivo
- **ANTES:**

```js
const pool = require('../capasBack/db');
```

- **DESPUÉS:**

```js
const pool = require('./db');
```

- **Por qué:** Cada microservicio ahora usa su propio db.js local, no el compartido.

---

## 🖥️ CAMBIOS EN MÁQUINAS VIRTUALES

---

### MV-1

- **Máquina:** servidorMenu
- **Acción:** Ejecutar comando SQL
- **Ruta:** MySQL en servidorMenu
- **Comando:**

```sql
CREATE DATABASE dbUsuarios;
CREATE DATABASE dbProductos;
CREATE DATABASE dbPedidos;
```

- **Propósito:** Crear las tres bases de datos independientes requeridas por la replanteación.

---

### MV-2

- **Máquina:** servidorMenu
- **Acción:** Ejecutar comando SQL
- **Ruta:** MySQL — dentro de `dbPedidos`
- **Comando:**

```sql
USE dbPedidos;

CREATE TABLE pedidos (
  id INT AUTO_INCREMENT PRIMARY KEY,
  id_usuario INT,
  total DECIMAL(10,2),
  estado ENUM('Pendiente', 'En preparación', 'Entregado', 'Cancelado'),
  fecha TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE pedido_detalles (
  id INT AUTO_INCREMENT PRIMARY KEY,
  id_pedido INT,
  id_producto INT,
  cantidad INT,
  precio_unitario DECIMAL(10,2)
);
```

- **Propósito:** Crear tablas de pedidos sin llaves foráneas ni referencias cruzadas, tal como indica la replanteación.

---

### MV-3

- **Máquina:** servidorMenu
- **Acción:** Ejecutar comando SQL — migrar datos existentes
- **Ruta:** MySQL en servidorMenu
- **Comando:**

```sql
-- Mover usuarios a dbUsuarios
USE dbUsuarios;
CREATE TABLE usuarios LIKE capasRestaurante.usuarios;
INSERT INTO dbUsuarios.usuarios SELECT * FROM capasRestaurante.usuarios;

-- Mover productos a dbProductos
USE dbProductos;
CREATE TABLE productos LIKE capasRestaurante.productos;
INSERT INTO dbProductos.productos SELECT * FROM capasRestaurante.productos;
```

- **Propósito:** Preservar los datos existentes al separar las bases de datos. No eliminar `capasRestaurante` hasta validar que todo funciona.

---

### MV-4

- **Máquina:** servidorMenu
- **Acción:** Instalar dependencia
- **Ruta:** `/ruta/del/proyecto/ms-pedidos/`
- **Comando:**

```bash
cd /ruta/del/proyecto/ms-pedidos
npm install axios
```

- **Propósito:** Habilitar la comunicación REST entre ms-pedidos y los otros microservicios.

---

### MV-5

- **Máquina:** servidorMenu
- **Acción:** Crear archivos
- **Ruta:** `ms-usuarios/db.js`, `ms-productos/db.js`, `ms-pedidos/db.js`
- **Contenido:** Ver Cambios 1, 2 y 3 del bloque de código
- **Propósito:** Cada microservicio necesita su propio archivo de conexión apuntando a su BD exclusiva.

---

### MV-6

- **Máquina:** servidorMenu
- **Acción:** Reiniciar microservicios tras aplicar los cambios
- **Comando:**

```bash
# Si usas pm2:
pm2 restart all

# Si los levantas manualmente:
node ms-usuarios/index.js &
node ms-productos/index.js &
node ms-pedidos/index.js &
```

- **Propósito:** Aplicar todos los cambios de código y conexión en los procesos activos.

---

## ⚠️ VALIDACIONES

| # | Validación | Cómo verificarla |
|---|---|---|
| 1 | Las 3 BDs existen y cada una tiene su tabla | `SHOW DATABASES;` y `SHOW TABLES;` en cada BD |
| 2 | `GET /api/usuarios/:id` responde con datos del usuario | `curl http://localhost:3001/api/usuarios/1` |
| 3 | `GET /api/productos/:id` responde con datos del producto | `curl http://localhost:3002/api/productos/1` |
| 4 | `POST /api/pedidos` crea pedido y sus detalles sin error | Postman o curl con body `{ id_usuario, total, productos[] }` |
| 5 | `GET /api/pedidos` retorna pedidos con `nombre_cliente` | `curl http://localhost:3003/api/pedidos` |
| 6 | Ningún `index.js` importa `capasBack/db.js` | `grep -r "capasBack" .` debe retornar vacío |
