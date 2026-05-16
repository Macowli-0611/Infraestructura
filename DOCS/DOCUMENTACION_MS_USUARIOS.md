# 👤 MICROSERVICIO DE USUARIOS (MS-Usuarios) — Deep Dive

Este documento de diseño explica de manera aislada y a la perfección el funcionamiento interno del **Microservicio de Usuarios (`ms-usuarios`)**. 

---

## 📌 1. Visión General y Ubicación

Este microservicio se encarga de todo lo relacionado con la autenticación, registro y consulta de la información de las personas (clientes, staff, admin).

*   **Carpeta raíz:** `/capasBack/ms-usuarios/`
*   **Máquina Virtual (Vagrant):** `servidorUsuarios` (IP privada `192.168.100.2`)
*   **Puerto de Node/Express:** `3001`
*   **Base de Datos local:** MySQL - `dbUsuarios` (Tabla `usuarios`)
*   **Prefijo base de las rutas:** `/api/usuarios`

---

## 📌 2. El Flujo de la Arquitectura MVC (Resumen de Vida de una Petición)

Cuando una petición web llega a este microservicio, siempre sigue este camino exacto:

1.  **Frontend o MS-Pedidos (Cliente HTTP)** envía una solicitud.
2.  **`index.js` (Entry point)**: Recibe la solicitud HTTP en el puerto 3001, pasa por los *middlewares* (Cors, Morgan, JSON) y la dirige al enrutador base.
3.  **`routes/usuarioRoutes.js` (Enrutador)**: Examina la URL y el método (GET, POST, etc.) y dice: *"Ah, esta ruta va a esta función específica del Controller"*.
4.  **`controllers/usuarioController.js` (Lógica de Negocio)**: Recibe los datos (ej. el `req.body`), extrae la información (desestructuración), orquesta validaciones básicas y le pide al Modelo que interactúe con la base de datos.
5.  **`models/usuarioModel.js` (Acceso a Datos)**: Ejecuta las consultas en SQL puro usando el archivo `db.js`. 
6.  **`db.js` (Base de Datos)**: Contiene el "Pool de conexiones" que inyecta la consulta real a la base de datos `dbUsuarios`.

---

## 📌 3. Componentes Línea por Línea (Rutas, Flujos y Código Exacto)

### 3.1. Puerta de Entrada: `index.js`
*   **Ubicación:** `ms-usuarios/index.js`

Aquí es donde Express abre sus puertas al mundo.
En las **líneas 13 a 18**, configuramos el prefijo y escuchamos a la red:
```javascript
// --- MONTAJE DE RUTAS MVC ---
app.use('/api/usuarios', usuarioRoutes);   // Cualquier URL que empiece con esto, dásela a las rutas.

// 🌍 PUERTO 3001
const PORT = 3001;
app.listen(PORT, '0.0.0.0', () => { ... });  // 0.0.0.0 es clave para dejar entrar peticiones desde fuera de la VM.
```

---

### 3.2. El Enrutador: `routes/usuarioRoutes.js`
*   **Ubicación:** `ms-usuarios/routes/usuarioRoutes.js`

Recibe el tráfico de `/api/usuarios` y lo reparte según el método HTTP y la ruta final.
En las **líneas 6 a 10** vemos el "mapa de rutas" exacto:
```javascript
router.post('/registro', usuarioController.registro);
router.post('/login', usuarioController.login);
router.get('/', usuarioController.listarUsuarios);
router.get('/:id', usuarioController.obtenerUsuario);
router.delete('/:id', usuarioController.eliminarUsuario);
```

---

### 3.3. El Controlador de Login (Ejemplo de Lógica de Negocio)
*   **Ubicación:** `ms-usuarios/controllers/usuarioController.js`

Tomemos como ejemplo el flujo del **Login** (Líneas 17 a 40 del controlador).

1.  **Recibe los datos del frontend:** `const { email, password } = req.body;`
2.  **Busca a través del Modelo:** `const usuario = await UsuarioModel.findByEmail(email);`
3.  **Valida si no existe:** `if (!usuario) return res.status(401).json({ error: 'Usuario no encontrado' });`
4.  **Si existe, valida la contraseña (actualmente en texto plano):** `if (usuario.password === password)`
5.  **Desestructura para NO mandar el password al frontend (Seguridad básica):**
    ```javascript
    const { password: _, ...usuarioSinPass } = usuario;
    res.json({ mensaje: 'Login exitoso', usuario: usuarioSinPass });
    ```

---

### 3.4. El Modelo de Base de Datos: `models/usuarioModel.js`
*   **Ubicación:** `ms-usuarios/models/usuarioModel.js`

Siguiendo el mismo ejemplo del login, ¿cómo trajo el Controller al usuario? El Modelo lo hizo usando el pool de base de datos extraído de `db.js`.
Por ejemplo, la función `findByEmail` en las **líneas 4 a 7**:
```javascript
findByEmail: async (email) => {
    const [results] = await db.query('SELECT * FROM usuarios WHERE email = ?', [email]);
    return results[0];
},
```
*(Usa `?` para inyección de dependencias y evitar SQL injection).*

---

## 📌 4. ¿Quién llama al MS-Usuarios y hacia dónde va la petición?

Este microservicio tiene **DOS tipos de clientes principales** (quiénes lo invocan):

### 1. Invocaciones Externas (Desde el Frontend / Cliente)
El navegador del cliente hace peticiones directas (vía `fetch()`) mapeadas a través de Vagrant (`localhost:3001` en el Mac mapea al `192.168.100.2:3001` de la VM).

*   **Petición de Login/Registro:**
    *   **Quién:** `capasFront/login.html` o `registro.html`
    *   **Cómo:** `fetch('http://localhost:3001/api/usuarios/login', { method: 'POST', body: ... })`
*   **Petición de Listar/Eliminar Usuarios:**
    *   **Quién:** Administrador ejecutando `capasFront/admin.html`
    *   **Cómo:** `fetch('http://localhost:3001/api/usuarios/', { method: 'GET' })`

### 2. Invocaciones Internas (Desde OTRO Microservicio)
Esta es la magia real de los microservicios distribuidos. **MS-Pedidos** orquesta la composición de datos.

*   **Validar Usuario para un Pedido:**
    *   **Quién:** El microservicio de pedidos (`ms-pedidos`).
    *   **Desde dónde:** Línea 45 de `ms-pedidos/controllers/pedidoController.js`.
    *   **Cómo:** Hace una petición REST síncrona internamente usando la IP privada de la red Vagrant.
    *   **El código que lo envía (en ms-pedidos):** `const usuarioRes = await axios.get(`http://192.168.100.2:3001/api/usuarios/${id_usuario}`);`
    *   **El destino en ms-usuarios:** Entra por el router `router.get('/:id')` → ejecuta `usuarioController.obtenerUsuario` → llama a `UsuarioModel.findById(id)` → busca en `dbUsuarios` y retorna un JSON `200` afirmando "El usuario existe y se llama X" (Líneas 51 a 59 del `usuarioController.js`).

---

## 📌 5. Resumen del Flujo Visual (Diagrama de Interacción Específico)

```mermaid
graph TD
    %% Clientes Externos y Red
    FrontLogin["Frontend (login.html)"] -- "POST http://localhost:3001/api/usuarios/login" --> ExpressRouter
    FrontAdmin["Frontend (admin.html)"] -- "GET http://localhost:3001/api/usuarios/" --> ExpressRouter
    MSPedidos["⚙️ MS-Pedidos (Otra VM)"] -- "GET http://192.168.100.2:3001/api/usuarios/:id" --> ExpressRouter
    
    %% Flujo Interno MS-Usuarios
    subgraph "💻 VM: servidorUsuarios (192.168.100.2)"
      subgraph "⚙️ MS-Usuarios (Puerto 3001)"
          ExpressRouter["index.js + usuarioRoutes.js \n(Router /api/usuarios)"]
          Controller["usuarioController.js \n(Lógica, Validaciones, Desestructuración)"]
          Model["usuarioModel.js \n(Queries SQL: SELECT, INSERT, DELETE)"]
          
          ExpressRouter --> Controller
          Controller --> Model
      end
      
      %% Base de Datos Aisalda
      Database[("🗄️ dbUsuarios (MySQL) \nTabla: usuarios")]
      Model -- "db.query() vía pool" --> Database
    end
```
