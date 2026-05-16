# 🗺️ MAPEO DIRECTO: "Si hago esto en la web, ¿dónde está en el código?"

Esta guía está diseñada exactamente para responder preguntas de tipo: *"Si le doy clic a este botón en la página, ¿dónde veo esa acción en las líneas de código?"* (Enfocado al Microservicio de Usuarios).

---

## 🎯 ACCIÓN 1: Cuando el cliente hace clic en "Iniciar Sesión" (Login)

Si el profesor o evaluador te dice: *"Muéstrame en el código qué pasa cuando aprieto el botón de Entrar en el Login"*, debes mostrar exactamente esto en orden:

### Paso 1: El disparador en el Frontend
*   **Archivo:** `capasFront/login.html`
*   **Línea exacta:** Línea 29 y Línea 59
*   **Qué decir:** "En el HTML (línea 29), el botón dispara la función `ejecutarLogin()`. Y aquí, en la **línea 59**, está el `fetch`. Esta es la línea clave donde mi frontend se conecta al backend a través de la URL `http://localhost:3001/api/usuarios/login`."

### Paso 2: La Puerta de Entrada en el Backend
*   **Archivo:** `capasBack/ms-usuarios/routes/usuarioRoutes.js`
*   **Línea exacta:** Línea 7
*   **Qué decir:** "La petición entra directamente a mi archivo de rutas. En la **línea 7** (`router.post('/login', usuarioController.login);`), Express recibe la petición y se la pasa a mi controlador."

### Paso 3: La Lógica (El Cerebro)
*   **Archivo:** `capasBack/ms-usuarios/controllers/usuarioController.js`
*   **Línea exacta:** Líneas 17 a 40 (Función `login`)
*   **Qué decir:** "Aquí está toda la lógica. En la **línea 18** recorto el email y el password. En la **línea 21** (`await UsuarioModel.findByEmail...`) mando a buscar a la persona a la base de datos. En la **línea 28** valido si su contraseña coincide. Y el truco final: en la **línea 30** quito su contraseña antes de contestarte al Frontend."

### Paso 4: La Base de Datos
*   **Archivo:** `capasBack/ms-usuarios/models/usuarioModel.js`
*   **Línea exacta:** Línea 5
*   **Qué decir:** "Mi modelo ejecuta el puro SQL. En la **línea 5** hacemos literalmente el `SELECT * FROM usuarios WHERE email = ?` y se lo devolvemos al controlador."

---

## 🎯 ACCIÓN 2: Cuando el cliente hace clic en "Registrarse"

Pregunta tipo: *"Quiero ver cómo guardas los datos del usuario nuevo en la tabla"*.

### Paso 1: El formulario
*   **Archivo:** `capasFront/registro.html`
*   **Línea exacta:** Línea 56
*   **Qué decir:** "El botón de guardar activa un `fetch` hacia el Método `POST` en la **línea 56**. Como ves en la línea 63, a todos los nuevos registros les paso explícitamente el rol de `'cliente'` por defecto desde el body, nadie se puede registrar como Admin aquí."

### Paso 2: La ruta
*   **Archivo:** `capasBack/ms-usuarios/routes/usuarioRoutes.js`
*   **Línea exacta:** Línea 6
*   **Qué decir:** "La ruta base `/registro` manda a llamar la función del controlador."

### Paso 3: La orden de guardado
*   **Archivo:** `capasBack/ms-usuarios/controllers/usuarioController.js`
*   **Línea exacta:** Línea 7
*   **Qué decir:** "Aquí recibo los datos. Lo más interesante es que en este `try/catch` de la línea 7 mando a crearlo, pero si la base de datos me arroja el error `ER_DUP_ENTRY` de MySQL (línea 10), sé perfectamente que el correo ya existe y evito que la aplicación explote, mandando un error `400` controlado."

### Paso 4: El INSERT final
*   **Archivo:** `capasBack/ms-usuarios/models/usuarioModel.js`
*   **Línea exacta:** Línea 23
*   **Qué decir:** "Y aquí en el Modelo, en la **línea 23** ejecuto el query parametrizado de Inserción directa (usando signos de interrogación para evitar inyección SQL)."

---

## 🎯 ACCIÓN 3: Cuando le das clic a "Confirmar Pedido" (La validación interna)

Pregunta trampa: *"¿Dónde cruzas la validación? Enséñame dónde aseguraste que el usuario del pedido de verdad existe en tu MS-Usuarios".*

**(OJO: Esto empieza en MS-Pedidos y salta a MS-Usuarios)**

### Paso 1: La Interrogación (Microservicio de Pedidos)
*   **Archivo:** `capasBack/ms-pedidos/controllers/pedidoController.js`
*   **Línea exacta:** Alrededor de la Línea 45
*   **Qué decir:** "Cuando alguien va a pagar, MS-Pedidos duda. Así que usa **Axios** en esta línea para mandarle un `GET` interno al otro servidor a su IP real (`192.168.100.2:3001/api/usuarios/[SU-ID]`)."

### Paso 2: La Respuesta (Microservicio de Usuarios)
*   **Archivo:** `capasBack/ms-usuarios/controllers/usuarioController.js`
*   **Línea exacta:** Líneas 51 a 59 (Función `obtenerUsuario`)
*   **Qué decir:** "Y aquí en MS-Usuarios, yo recibo ese llamado interno en la **línea 51**. Busco al usuario por ID. Si no lo encuentro o te paso un ID falso (`línea 55`), corto de regreso mandando un 404, de modo que el Pedido en la otra máquina recibe el error y rechaza la compra general. Si sí existe, lo devuelvo y tu orden se crea."
