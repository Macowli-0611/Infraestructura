# Guía Definitiva: Visualizar Platos en los Pedidos

Este documento contiene **exactamente** el código que debes buscar y el código nuevo por el cual lo debes reemplazar. Está todo consolidado aquí y no omito ninguna línea.

---

## 1. BASE DE DATOS (MySQL)

Abre la terminal de MySQL o phpMyAdmin, selecciona la base de datos `capasRestaurante` y **ejecuta este código**:

```sql
CREATE TABLE pedido_detalles (
    id INT AUTO_INCREMENT PRIMARY KEY,
    id_pedido INT NOT NULL,
    id_producto INT NOT NULL,
    cantidad INT NOT NULL,
    precio_unitario DECIMAL(10,2) NOT NULL,
    FOREIGN KEY (id_pedido) REFERENCES pedidos(id) ON DELETE CASCADE,
    FOREIGN KEY (id_producto) REFERENCES productos(id) ON DELETE CASCADE
);
```

---

## 2. BACKEND ([capasBack/ms-pedidos/index.js](file:///Users/usuario/Desktop/proyecto-restaurante/capasBack/ms-pedidos/index.js))

En este archivo hay 3 bloques que debes reemplazar.

**BLOQUE A (Ruta POST de crear pedido):**
Busca exactamente esto:
```javascript
// 3. POST: Crear Pedido (Desde el carrito)
app.post('/api/pedidos', async (req, res) => {
    const { id_usuario, total } = req.body;
    try {
        const query = 'INSERT INTO pedidos (id_usuario, total, estado) VALUES (?, ?, ?)';
        const [results] = await db.query(query, [id_usuario, total, 'Pendiente']);
        res.json({ mensaje: '✅ Pedido recibido en cocina (MS-PEDIDOS)', id_pedido: results.insertId });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});
```

**Reemplázalo completamente por esto:**
```javascript
// 3. POST: Crear Pedido (Desde el carrito)
app.post('/api/pedidos', async (req, res) => {
    const { id_usuario, total, productos } = req.body;
    try {
        const queryPedido = 'INSERT INTO pedidos (id_usuario, total, estado) VALUES (?, ?, ?)';
        const [resultadoPedido] = await db.query(queryPedido, [id_usuario, total, 'Pendiente']);
        const id_nuevo_pedido = resultadoPedido.insertId;

        if (productos && productos.length > 0) {
            for (const item of productos) {
                const queryDetalle = 'INSERT INTO pedido_detalles (id_pedido, id_producto, cantidad, precio_unitario) VALUES (?, ?, ?, ?)';
                await db.query(queryDetalle, [id_nuevo_pedido, item.id_producto, item.cantidad, item.precio]);
            }
        }
        res.json({ mensaje: '✅ Pedido elaborado en cocina', id_pedido: id_nuevo_pedido });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});
```

---

**BLOQUE B (Ruta GET de listar pedidos):**
Busca exactamente esto:
```javascript
// 1. GET: Listar todos los pedidos (Para Admin/Staff)
app.get('/api/pedidos', async (req, res) => {
    try {
        const query = `
            SELECT p.*, u.nombre as cliente 
            FROM pedidos p 
            LEFT JOIN usuarios u ON p.id_usuario = u.id 
            ORDER BY p.fecha DESC`;
        const [results] = await db.query(query);
        res.json(results);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});
```

**Reemplázalo completamente por esto:**
```javascript
// 1. GET: Listar todos los pedidos (Para Admin/Staff)
app.get('/api/pedidos', async (req, res) => {
    try {
        const query = `
            SELECT p.*, u.nombre as cliente 
            FROM pedidos p 
            LEFT JOIN usuarios u ON p.id_usuario = u.id 
            ORDER BY p.fecha DESC`;
        const [pedidos] = await db.query(query);

        for (let pedido of pedidos) {
            const queryDetalles = `
                SELECT pd.cantidad, pd.precio_unitario, pr.nombre as nombre_producto
                FROM pedido_detalles pd
                JOIN productos pr ON pd.id_producto = pr.id
                WHERE pd.id_pedido = ?`;
            const [detalles] = await db.query(queryDetalles, [pedido.id]);
            pedido.detalles = detalles;
        }
        res.json(pedidos);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});
```

---

**BLOQUE C (Ruta GET historial por usuario):**
Busca exactamente esto:
```javascript
// 2. GET: Historial por Usuario (Para que el cliente vea sus pedidos)
app.get('/api/pedidos/usuario/:id_usuario', async (req, res) => {
    const { id_usuario } = req.params;
    try {
        const [results] = await db.query('SELECT * FROM pedidos WHERE id_usuario = ? ORDER BY fecha DESC', [id_usuario]);
        res.json(results);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});
```

**Reemplázalo completamente por esto:**
```javascript
// 2. GET: Historial por Usuario (Para que el cliente vea sus pedidos)
app.get('/api/pedidos/usuario/:id_usuario', async (req, res) => {
    const { id_usuario } = req.params;
    try {
        const [pedidosUsuario] = await db.query('SELECT * FROM pedidos WHERE id_usuario = ? ORDER BY fecha DESC', [id_usuario]);

        for (let pedido of pedidosUsuario) {
            const queryDetalles = `
                SELECT pd.cantidad, pd.precio_unitario, pr.nombre as nombre_producto
                FROM pedido_detalles pd
                JOIN productos pr ON pd.id_producto = pr.id
                WHERE pd.id_pedido = ?`;
            const [detalles] = await db.query(queryDetalles, [pedido.id]);
            pedido.detalles = detalles;
        }
        res.json(pedidosUsuario);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});
```

---

## 3. FRONTEND: El Carrito ([capasFront/pedidos.html](file:///Users/usuario/Desktop/proyecto-restaurante/capasFront/pedidos.html))

Busca exactamente este bloque dentro de la función [finalizarCompra()](file:///Users/usuario/Desktop/proyecto-restaurante/capasFront/pedidos.html#112-141) (línea 117):
```javascript
                // LLAMADA AL MS-PEDIDOS (Puerto 3003)
                const res = await fetch(URL_PEDIDOS, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        id_usuario: usuario.id,
                        total: totalCompra
                    })
                });
```

**Reemplázalo completamente por esto:**
```javascript
                // LLAMADA AL MS-PEDIDOS (Puerto 3003)
                const res = await fetch(URL_PEDIDOS, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        id_usuario: usuario.id,
                        total: totalCompra,
                        productos: carrito
                    })
                });
```

---

## 4. FRONTEND: El Panel del Staff ([capasFront/admin.html](file:///Users/usuario/Desktop/proyecto-restaurante/capasFront/admin.html))

**BLOQUE A (La Tabla HTML):**
Busca exactamente esto en la línea 51:
```html
                            <thead class="table-dark">
                                <tr>
                                    <th>ID</th>
                                    <th>Cliente</th>
                                    <th>Total</th>
                                    <th>Estado</th>
                                    <th>Acción</th>
                                </tr>
                            </thead>
```

**Reemplázalo completamente por esto (se agrega 'Platos a Cocinar'):**
```html
                            <thead class="table-dark">
                                <tr>
                                    <th>ID</th>
                                    <th>Cliente</th>
                                    <th>Platos a Cocinar</th>
                                    <th>Total</th>
                                    <th>Estado</th>
                                    <th>Acción</th>
                                </tr>
                            </thead>
```

**BLOQUE B (La Función cargarPedidos):**
Busca exactamente esto en la línea 125:
```javascript
        // --- MS-PEDIDOS (3003) ---
        async function cargarPedidos() {
            try {
                const res = await fetch(URL_PEDIDOS);
                const pedidos = await res.json();
                document.getElementById('tabla-pedidos').innerHTML = pedidos.map(p => `
                    <tr>
                        <td>#${p.id}</td><td>${p.cliente || 'Anonimo'}</td><td>$${p.total}</td>
                        <td>
                            <select onchange="actualizarEstado(${p.id}, this.value)" class="form-select form-select-sm">
                                <option value="Pendiente" ${p.estado === 'Pendiente' ? 'selected' : ''}>Pendiente</option>
                                <option value="En preparación" ${p.estado === 'En preparación' ? 'selected' : ''}>En preparación</option>
                                <option value="Listo" ${p.estado === 'Listo' ? 'selected' : ''}>Listo</option>
                                <option value="Entregado" ${p.estado === 'Entregado' ? 'selected' : ''}>Entregado</option>
                            </select>
                        </td>
                        <td><button onclick="eliminarPedido(${p.id})" class="btn btn-outline-danger btn-sm">🗑️</button></td>
                    </tr>`).join('');
            } catch (e) { console.error("Error pedidos:", e); }
        }
```

**Reemplázalo completamente por esto:**
```javascript
        // --- MS-PEDIDOS (3003) ---
        async function cargarPedidos() {
            try {
                const res = await fetch(URL_PEDIDOS);
                const pedidos = await res.json();
                document.getElementById('tabla-pedidos').innerHTML = pedidos.map(p => {
                    let listaPlatos = "";
                    if (p.detalles && p.detalles.length > 0) {
                        listaPlatos = `<ul>`;
                        p.detalles.forEach(item => {
                            listaPlatos += `<li>${item.cantidad}x ${item.nombre_producto} - $${item.precio_unitario}</li>`;
                        });
                        listaPlatos += `</ul>`;
                    } else {
                        listaPlatos = `<span class="text-muted small">Sin detalle</span>`;
                    }

                    return `
                    <tr>
                        <td>#${p.id}</td>
                        <td>${p.cliente || 'Anonimo'}</td>
                        <td>${listaPlatos}</td>
                        <td>$${p.total}</td>
                        <td>
                            <select onchange="actualizarEstado(${p.id}, this.value)" class="form-select form-select-sm">
                                <option value="Pendiente" ${p.estado === 'Pendiente' ? 'selected' : ''}>Pendiente</option>
                                <option value="En preparación" ${p.estado === 'En preparación' ? 'selected' : ''}>En preparación</option>
                                <option value="Listo" ${p.estado === 'Listo' ? 'selected' : ''}>Listo</option>
                                <option value="Entregado" ${p.estado === 'Entregado' ? 'selected' : ''}>Entregado</option>
                            </select>
                        </td>
                        <td><button onclick="eliminarPedido(${p.id})" class="btn btn-outline-danger btn-sm">🗑️</button></td>
                    </tr>`;
                }).join('');
            } catch (e) { console.error("Error pedidos:", e); }
        }
```

---

## 5. FRONTEND: Historial del Cliente ([capasFront/historial.html](file:///Users/usuario/Desktop/proyecto-restaurante/capasFront/historial.html))

**BLOQUE A (La Tabla HTML):**
Busca exactamente esto (aprox. línea 38):
```html
                                <thead class="table-light">
                                    <tr>
                                        <th>ID Pedido</th>
                                        <th>Fecha</th>
                                        <th>Total Pagado</th>
                                        <th>Estado Actual</th>
                                    </tr>
                                </thead>
                                <tbody id="tabla-historial">
                                    <tr>
                                        <td colspan="4" class="text-center py-4 text-muted">Cargando historial...</td>
                                    </tr>
                                </tbody>
```

**Reemplázalo por esto:**
```html
                                <thead class="table-light">
                                    <tr>
                                        <th>ID Pedido</th>
                                        <th>Fecha</th>
                                        <th>Detalles</th>
                                        <th>Total Pagado</th>
                                        <th>Estado Actual</th>
                                    </tr>
                                </thead>
                                <tbody id="tabla-historial">
                                    <tr>
                                        <td colspan="5" class="text-center py-4 text-muted">Cargando historial...</td>
                                    </tr>
                                </tbody>
```

**BLOQUE B (La Función cargarHistorial):**
Busca el bloque donde se retorna la fila (línea 95):
```javascript
                    return `
                    <tr>
                        <td><span class="fw-bold">#${p.id}</span></td>
                        <td class="small">${fechaLocal}</td>
                        <td class="fw-bold text-success">$${p.total}</td>
                        <td><span class="badge ${colorBadge} rounded-pill px-3 py-2">${p.estado}</span></td>
                    </tr>`;
```

**Reemplázalo por esto:**
```javascript
                    let listaPlatos = "";
                    if (p.detalles && p.detalles.length > 0) {
                        listaPlatos = `<ul class="list-unstyled mb-0">`;
                        p.detalles.forEach(item => {
                            listaPlatos += `<li><small>✔️ ${item.cantidad}x ${item.nombre_producto}</small></li>`;
                        });
                        listaPlatos += `</ul>`;
                    } else {
                        listaPlatos = `<span class="text-muted small">Sin detalle</span>`;
                    }

                    return `
                    <tr>
                        <td><span class="fw-bold">#${p.id}</span></td>
                        <td class="small">${fechaLocal}</td>
                        <td>${listaPlatos}</td>
                        <td class="fw-bold text-success">$${p.total}</td>
                        <td><span class="badge ${colorBadge} rounded-pill px-3 py-2">${p.estado}</span></td>
                    </tr>`;
```
