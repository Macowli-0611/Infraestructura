# Documentación Técnica Exhaustiva: Proyecto "MicroRestaurante"

Este documento detalla la arquitectura, el diseño y el funcionamiento interno del sistema de gestión para restaurantes "MicroRestaurante". Sirve como guía de referencia central para agentes de IA y desarrolladores, permitiendo entender su funcionamiento de extremo a extremo, desde la UI en el cliente, la lógica de microservicios, la persistencia de datos y la infraestructura subyacente de máquinas virtuales.

---

## 1. Visión General del Sistema y Arquitectura General
El proyecto "MicroRestaurante" implementa una arquitectura basada en **Microservicios**. El sistema está compuesto por las siguientes capas:

- **Frontend (`capasFront/`)**: Un cliente monolítico servido por archivos HTML planos, estilizados con Bootstrap y usando Vanilla JavaScript para la interactividad.
- **Backend (`capasBack/`)**: Colección de microservicios desarrollados en Node.js y Express, con una base de datos centralizada MySQL compartida (`db.js`).
- **Infraestructura Virtual (Vagrant)**: 3 Máquinas Virtuales (Ubuntu) bajo VMware configuradas vía `Vagrantfile`.

### Diagrama Lógico de la Arquitectura
```mermaid
flowchart TD
    subgraph Frontend [Cliente / Navegador]
        A(Archivos HTML, Vanilla JS)
    end
    
    subgraph Mapeo de Puertos y Proxy 
        C[Servidor Web / Nginx en servidorMenu]
    end

    subgraph Backend_Microservicios [Máquina Virtual: servidorMenu IP: 192.168.100.3 ]
        MS1[ms-usuarios :3001]
        MS2[ms-productos :3002]
        MS3[ms-pedidos :3003]
        DB[(MySQL DB :3306)]
    end

    subgraph MV_Usuarios [Máquina Virtual: servidorUsuarios IP: 192.168.100.2]
        V2(Posible uso secundario/Reserva)
    end

    subgraph MV_Pedidos [Máquina Virtual: servidorPedidos IP: 192.168.100.4]
        V3(Posible uso secundario/Reserva)
    end

    A -->|Peticiones /api/*| C
    C -->|Ruteo interno| MS1
    C -->|Ruteo interno| MS2
    C -->|Ruteo interno| MS3
    
    MS1 --> DB
    MS2 --> DB
    MS3 --> DB
```
> [!NOTE] 
> Aunque el `Vagrantfile` define tres servidores (`servidorUsuarios`, `servidorMenu`, `servidorPedidos`), el archivo indica explícitamente que **“servidorMenu (AHORA servidor unificado)”** aloja todo (puertos 3000 a 3003 forwardeados y 80 forwardeado al 8080 del host). Por esto, la BD y todos los microservicios están conectados a la IP `192.168.100.3`.

---

## 2. Infraestructura y Máquinas Virtuales (Vagrant)
El entorno de ejecución virtualizado se centraliza en el archivo `/Users/usuario/Desktop/proyecto-restaurante/Vagrantfile`.

**Proveedor de Virtualización:** VMware Desktop (`vmware_desktop`) optimizado para Mac M4 y arquitectura ARM64 (`spox/ubuntu-arm`).

Las máquinas virtuales creadas son:
1. **servidorUsuarios** (`192.168.100.2`): Proyectado inicialmente para el tráfico de usuarios en aislamiento.
2. **servidorMenu** (`192.168.100.3`): Servidor Unificado que expone los servicios al exterior y la Base de datos. Expone los siguientes mapeos de puerto:
   - Guest: `80` -> Host: `8080`
   - Guest: `3000` -> Host: `3000`
   - Guest: `3001` -> Host: `3001` (ms-usuarios)
   - Guest: `3002` -> Host: `3002` (ms-productos)
   - Guest: `3003` -> Host: `3003` (ms-pedidos)
3. **servidorPedidos** (`192.168.100.4`): Proyectado inicialmente para el microservicio de gestión rápida de pedidos.

> [!WARNING]
> Para lanzar o detener la infraestructura se ejecutan los comandos estándar de Vagrant en la terminal sobre el directorio raíz del proyecto: `vagrant up`, `vagrant halt`, o `vagrant reload`.

---

## 3. Base de Datos
Todos los microservicios se conectan a un pool de base de datos de MySQL unificado vía `capasBack/db.js`.
- Host: `192.168.100.3`
- Usuario/Contraseña: `root` / `0611`
- Nombre de la DB: `capasRestaurante`

### Estructura Inferida (Tablas y Relaciones Clave):
| Tabla | Columnas Conocidas | Propósito |
|---------|----------|----------|
| **`usuarios`** | `id`, `nombre`, `email`, `password`, `telefono`, `rol` (Cliente, Admin, Staff) | Almacena administradores y clientes. |
| **`productos`** | `id`, `nombre`, `precio`, `descripcion`, `imagen_url`, `disponible` (1, 0) | Catálogo de menú (comidas). |
| **`pedidos`** | `id`, `id_usuario` (FK), `total`, `estado`, `fecha` | Cabeceras de los pedidos de carrito. |
| **`pedido_detalles`** | `id_pedido` (FK), `id_producto` (FK), `cantidad`, `precio_unitario` | Detalle específico de la compra. |

---

## 4. Backend (Capa de Microservicios)
El backend está compuesto de 3 microservicios modulares escritos con Express en Node.js.
Un script llamado `capasBack/start-all.js` levanta todos al tiempo utilizando `child_process.spawn()`.

### 4.1 Microservicio de Usuarios (`ms-usuarios/index.js` - Puerto 3001)
Aborda la autenticación y usuarios.
* Endpoints disponibles:
  * `POST /api/usuarios/registro`: Inserta en `usuarios`.
  * `POST /api/usuarios/login`: Valida usuario y contraseña; retorna sin la contraseña (sin token JWT).
  * `GET /api/usuarios`: Devuelve los usuarios, exceptuando otros administradores. (Para panel Admin).
  * `DELETE /api/usuarios/:id`: Borra un usuario del sistema (Panel Admin).

### 4.2 Microservicio de Productos (`ms-productos/index.js` - Puerto 3002)
Gestiona el catálogo de menú.
* Endpoints disponibles:
  * `GET /api/productos`: Lista todo el menú desde la tabla `productos`.
  * `POST /api/productos`: Crea un plato nuevo.
  * `PUT /api/productos/:id/disponibilidad`: Altera el flag `disponible` a agotado/disponible.
  * `DELETE /api/productos/:id`: Borrado permanente de un producto.

### 4.3 Microservicio de Pedidos (`ms-pedidos/index.js` - Puerto 3003)
Procesa tanto histórico como creaciones de venta.
* Endpoints disponibles:
  * `GET /api/pedidos`: Lista todos los pedidos con sus detalles (hace una consulta para la orden, luego un loop sobre la tabla detalles). Usado por Administradores.
  * `GET /api/pedidos/usuario/:id_usuario`: Igual al anterior, pero filtrado al historial. Usado por el cliente final.
  * `POST /api/pedidos`: Toma el objeto `productos: []` proveniente del front (el carrito) y crea la transacción, insertando 1 a N de productos en `pedido_detalles`.
  * `PUT /api/pedidos/:id`: Cambia el atributo `estado` (Pendiente, En Preparación, Listo, Entregado).

---

## 5. Frontend (Capa de Presentación)
Se encuentra en `capasFront/`. Utiliza librerías de `Bootstrap 5.3` vía CDN. No existe un framework compilado (no se usa React o Angular), sino código JavaScript en la misma estructura HTML.

* **`index.html`**: Presenta el menú base buscando en `/api/productos`. Muestra el diseño en un grid en un bucle `.map()`. Hay botones de "+/-" para agregar cantidades al `localStorage` llamado `carrito`.
* **`registro.html` y `login.html`**: Los formularios de ingreso. Conectados a `/api/usuarios/*`. Los tokens (autenticación) no existen; el servidor responde el objeto de usuario y el frontend lo guarda íntegro en `localStorage.setItem('usuario', ...)`.
* **`pedidos.html`**: Representa el "Carrito". Lee `localStorage.getItem('carrito')` e interpola cada elemento (precio x cantidad). Contiene el botón "Confirmar y pagar" simulado (en efectivo, tarjeta, tc) que se enlaza contra `/api/pedidos`.
* **`historial.html`**: (Archivo inspeccionado externamente por su convención). Lee su historial como "Mis pedidos" desde `/api/pedidos/usuario/:id`.
* **`admin.html`**: El panel integral del administrador y Staff. Lee todos los microservicios sin distinción (`3001`, `3002`, `3003` simultáneamente) presentando 3 paneles de control principales con Vanilla JS asíncrono para eliminar, actualizar status, modificar menú y ver usuarios de control.

---

## 6. Flujo Completo de un Pedido (Trazabilidad)

Para dar una explicación concisa y un hilo unificado hacia un futuro modelo que tenga que meter mano al registro y compras del cliente:

1. **Autenticación (Local Storage)**
   - El cliente ingresa en `login.html`.
   - Se ejecuta el `fetch('/api/usuarios/login', ...)` (Puerto 3001).
   - El front recibe la respuesta y hace `localStorage.setItem('usuario', ...)` y el navegador te redirige a `index.html`.
2. **Visualizar el Menú (Catálogo)**
   - En `index.html` (Línea 160) se ejecuta de inmediato la función `cargarPlatos()` haciendo Fetch de `GET /api/productos` (Puerto 3002).
   - Solo se dibujan los iterables donde su propiedad local `disponible === 1`.
3. **Guardar Carrito Localmente**
   - El usuario pulsa "Llevar a la Mesa".
   - `agregarAlCarrito(...)` inserta en la variable global `let carrito = ...` y la salva en `localStorage.setItem('carrito')`.
4. **Checkout Fijo (Pagar)**
   - El cliente navega a `pedidos.html`. Se verifica que `localStorage.getItem('usuario')` existe, si no, es expulsado al login.
   - El total se sumariza mediante la iteración de objeto `carrito` local.
5. **Creación en Base de Datos de Pedido**
   - Al darle "Confirmar y pagar" -> Llama a `finalizarCompra()`.
   - Efectúa Fetch sobre `POST /api/pedidos` (Puerto 3003) mandando un JSON: `{ id_usuario, total, productos }`.
   - El `index.js` (Línea 75 de MS-Pedidos) inserta **Cabecera** y luego en un **bucle For iterativo inserta línea por línea** el detalle del pedido en `pedido_detalles`.
   - Se vacía el localStorage del carrito.
6. **Cocina/Supervisor lo verifica**
   - El Admin logueado mira `admin.html`. Al entrar se gatilla `cargarPedidos()` hacia `GET /api/pedidos` (Puerto 3003).
   - Puede accionar un listbox "Pendiente", "Cocina", etc, enviando un `PUT /api/pedidos/:id`.

**¡Con este documento, cualquier IA o nuevo desarrollador puede comprender, localizar y realizar modificaciones certeras a la capa frontend, lógica de backend compartida, y despliegue del MS Vagrant!**
