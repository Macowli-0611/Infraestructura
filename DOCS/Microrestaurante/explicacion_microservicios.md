# Documentación de Microservicios: Proyecto Restaurante

Esta guía técnica está diseñada para que cada integrante del equipo pueda exponer su microservicio asignado con claridad. La arquitectura del sistema divide la lógica de negocio en tres módulos independientes (Microservicios), lo cual permite que si un módulo falla, los demás sigan operando normalmente.

Todos los microservicios comparten la misma base de datos MySQL centralizada (ubicada en `192.168.100.3`), la cual es consultada utilizando la librería `mysql2/promise` mediante un archivo común llamado [db.js](file:///Users/usuario/Desktop/proyecto-restaurante/capasBack/db.js). Además, cada microservicio fue desarrollado utilizando **Node.js** con el framework **Express**.

---

## 1. Microservicio de Usuarios (MS-Usuarios)
**Responsabilidad:** Autenticación, control de acceso y gestión de clientes/empleados.  
**Puerto Local:** `3001`  
**Tabla de Base de Datos:** `usuarios`

Este microservicio se encarga exclusivamente de saber quién entra al sistema y con qué permisos. No conoce nada sobre comida ni facturas, solo administra identidades (Emails, Contraseñas, Roles). 

### Endpoints (Rutas) Principales:

* **`POST /api/usuarios/login`**
  * **Quién lo llama:** La web [login.html](file:///Users/usuario/Desktop/proyecto-restaurante/capasFront/login.html) cuando el usuario ingresa sus datos.
  * **Cómo funciona:** Recibe un `email` y `password`. Hace un `SELECT` a la base de datos buscando el correo. Si existe y la contraseña coincide, le responde al Front-End con los datos del usuario (omitiendo la contraseña por seguridad). El Frontend guarda estos datos en el `localStorage` para saber el Rol (Si es "Admin" lo envía al panel, si es "Cliente" lo envía al Menú).
  
* **`POST /api/usuarios/registro`**
  * **Quién lo llama:** La web [registro.html](file:///Users/usuario/Desktop/proyecto-restaurante/capasFront/registro.html).
  * **Cómo funciona:** Recibe los datos del formulario (Nombre, Email, Teléfono, Contraseña). Ejecuta un `INSERT INTO` en la base de datos para crear la cuenta. Por defecto, le asigna el rol `"Cliente"`. Si el correo ya existe, detecta el error de duplicado de la base de datos (`ER_DUP_ENTRY`) y devuelve un mensaje de falla.

* **`GET /api/usuarios` & `DELETE /api/usuarios/:id`**
  * **Quién lo llama:** La web [admin.html](file:///Users/usuario/Desktop/proyecto-restaurante/capasFront/admin.html).
  * **Cómo funciona:** El `GET` trae una lista de todos los usuarios registrados excluyendo a los administradores (`rol != "admin"`) para que el Staff pueda ver qué clientes existen. El `DELETE` permite que el administrador borre permanentemente a un usuario del sistema (`DELETE FROM usuarios`).

---

## 2. Microservicio de Productos / Menú (MS-Productos)
**Responsabilidad:** Gestión de la oferta gastronómica del restaurante, catálogo de platos y control de inventario/disponibilidad.  
**Puerto Local:** `3002`  
**Tabla de Base de Datos:** `productos`

Este microservicio es el "corazón visual" del negocio. Si este servidor llegase a caerse, los clientes podrían iniciar sesión, pero verían un menú vacío.

### Endpoints (Rutas) Principales:

* **`GET /api/productos`**
  * **Quién lo llama:** El [index.html](file:///Users/usuario/Desktop/proyecto-restaurante/capasFront/index.html) (vistazo del Menú) y el [admin.html](file:///Users/usuario/Desktop/proyecto-restaurante/capasFront/admin.html) (Panel de control).
  * **Cómo funciona:** Ejecuta un `SELECT * FROM productos`. El Front-End recibe toda la lista, pero la vista del cliente tiene un filtro en JavaScript (`filter(p => p.disponible === 1)`) para que los clientes solo vean lo que está habilitado para vender, mientras que el Administrador sí ve todo para poder apagar o encender platos.

* **`POST /api/productos`**
  * **Quién lo llama:** El panel de [admin.html](file:///Users/usuario/Desktop/proyecto-restaurante/capasFront/admin.html) cuando el dueño añade un plato nuevo.
  * **Cómo funciona:** Inserta un nuevo registro pidiendo Nombre, Precio, Descripción y la URL de una foto. Por defecto, cuando el plato es creado, su propiedad `disponible` se inicializa en `1` (Activo).

* **`PUT /api/productos/:id/disponibilidad`**
  * **Quién lo llama:** El panel de [admin.html](file:///Users/usuario/Desktop/proyecto-restaurante/capasFront/admin.html) mediante un interruptor (switch).
  * **Cómo funciona:** Una herramienta vital para restaurantes. En lugar de borrar un plato cuando se acaban los ingredientes, este método recibe un 1 o un 0, y hace un `UPDATE` en la tabla para marcar si el plato sigue a la venta. 

* **`DELETE /api/productos/:id`**
  * **Cómo funciona:** Borra permanentemente el registro de un platillo.

---

## 3. Microservicio de Pedidos (MS-Pedidos)
**Responsabilidad:** Procesar el carrito de compras, generar facturas y llevar la trazabilidad del estado de las órdenes (Cocina, Entregado, etc.).  
**Puerto Local:** `3003`   
**Tabla de Base de Datos:** `pedidos` 

Este es el servicio que une las entidades. Necesita crear órdenes enlazando los Usuarios con el Total a pagar.

### Endpoints (Rutas) Principales:

* **`POST /api/pedidos`**
  * **Quién lo llama:** La web [pedidos.html](file:///Users/usuario/Desktop/proyecto-restaurante/capasFront/pedidos.html) (El Carrito).
  * **Cómo funciona:** Cuando el cliente finaliza la compra, manda su número de ID (`id_usuario`) y el `total` en dinero de su carrito. El microservicio inserta esto en la base de datos e inmediatamente le asigna el estado `"Pendiente"`, informando a cocina que hay una nueva orden.

* **`GET /api/pedidos` (Listado Global)**
  * **Quién lo llama:** El panel [admin.html](file:///Users/usuario/Desktop/proyecto-restaurante/capasFront/admin.html).
  * **Cómo funciona:** Este es un query complejo. Utiliza un `LEFT JOIN` (Unión de tablas) para combinar la tabla `pedidos` con la tabla `usuarios`. Esto permite que el administrador vea no solo qué pedido se hizo, sino **quién** lo hizo (el nombre del cliente asociado a esa orden). Ordena los resultados por fecha descendente.

* **`GET /api/pedidos/usuario/:id_usuario` (Historial Personal)**
  * **Quién lo llama:** La web [historial.html](file:///Users/usuario/Desktop/proyecto-restaurante/capasFront/historial.html).
  * **Cómo funciona:** Extrae de la URL el ID del usuario (`req.params`) y busca únicamente las órdenes que le pertenecen a esa persona. Es el historial de compras personal del cliente.

* **`PUT /api/pedidos/:id`**
  * **Quién lo llama:** El panel [admin.html](file:///Users/usuario/Desktop/proyecto-restaurante/capasFront/admin.html).
  * **Cómo funciona:** Permite que el dueño o el Chief del restaurante actualicen el estado del pedido a medida que avanza (Ejemplo: de "Pendiente" a "En Preparación" o a "Entregado"). Recibe el nuevo string de `estado` y hace un `UPDATE` en la fila correspondiente.
