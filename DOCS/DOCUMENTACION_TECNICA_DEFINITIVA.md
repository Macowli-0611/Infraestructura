# 📖 DOCUMENTACIÓN TÉCNICA COMPLETA — SISTEMA MICRORESTAURANTE

> **Versión:** 2.0 (Actualizada)  
> **Fecha:** Mayo 2026  
> **Nivel:** Profesional — Entorno de Redes y Sistemas Distribuidos

---

## 📌 1. CONTEXTO DEL PROBLEMA Y REQUERIMIENTOS

El sistema **MicroRestaurante** es una solución digital y distribuida diseñada para gestionar el flujo operativo de un restaurante a través de tres áreas funcionales:

### 1.1 Roles del Sistema
*   **Cliente (`cliente`):** Puede registrarse, iniciar sesión, explorar el menú en tiempo real, armar un carrito de compras local, confirmar pedidos y consultar su historial de compras personal.
*   **Cocina / Staff (`staff`):** Tiene permisos para iniciar sesión, visualizar pedidos entrantes pendientes de preparación, y actualizar su estado a lo largo del flujo de cocina (`Pendiente` → `En preparación` → `Listo` → `Entregado`).
*   **Administrador (`admin`):** Administra el catálogo de platos (creación, eliminación y disponibilidad), gestiona usuarios del sistema (registro de personal de staff, listar clientes y eliminar cuentas) y supervisa el panel de pedidos y ventas.

### 1.2 Requerimientos Funcionales por Módulo
1.  **Módulo de Usuarios (`ms-usuarios`):**
    *   Registro de nuevos clientes con rol `'Cliente'` por defecto. El correo electrónico debe ser único en la persistencia.
    *   Autenticación de credenciales de acceso (Login) verificando email y contraseña.
    *   Listado de usuarios registrados en el sistema excluyendo a los administradores (`rol != "admin"`).
    *   Consulta de datos de usuario por identificador único (ID) para verificaciones internas.
    *   Eliminación permanente de cuentas de usuario.
2.  **Módulo de Productos/Menú (`ms-productos`):**
    *   Obtención y renderizado del catálogo completo de platos. El cliente visualiza solo los platos marcados como disponibles (`disponible === 1`).
    *   Creación, edición y eliminación de platos con nombre, descripción, precio y URL de imagen.
    *   Modificación del estado de disponibilidad de un plato (Disponible/Agotado) mediante un flag booleano.
3.  **Módulo de Pedidos (`ms-pedidos`):**
    *   Creación de pedidos validando de forma remota que el usuario existe y que cada producto seleccionado está disponible y conserva su precio real en la base de datos.
    *   Listado general de pedidos entrantes enriquecido con el nombre del cliente y los detalles de cada producto consumido.
    *   Historial de pedidos individual por cliente.
    *   Actualización del estado del pedido por el personal de cocina.
    *   Eliminación física del pedido (removiendo primero sus detalles para mantener la integridad referencial).

---

## 📌 2. ARQUITECTURA DEL SISTEMA

El sistema implementa una **arquitectura de microservicios distribuidos** con persistencia desacoplada y orquestación de contenedores. 

```mermaid
flowchart TB
    subgraph Cliente [Cliente / Navegador]
        FE["Interfaz de Usuario SPA (HTML, JS, Bootstrap)"]
    end
    
    subgraph Proxy [Proxy Inverso & Enrutamiento]
        NGINX["Servidor Nginx (Front-end & Proxy) :80"]
    end

    subgraph K8S [Clúster de Kubernetes - Namespace: microrestaurante]
        subgraph MS_Usuarios [Nodo Usuarios]
            MSU["ms-usuarios (Node.js/Express) :3001"]
            DBU[("dbUsuarios (MySQL) :3306")]
        end

        subgraph MS_Productos [Nodo Productos]
            MSP["ms-productos (Node.js/Express) :3002"]
            DBP[("dbProductos (MySQL) :3306")]
        end

        subgraph MS_Pedidos [Nodo Pedidos]
            MSPE["ms-pedidos (Node.js/Express) :3003"]
            DBPE[("dbPedidos (MySQL) :3306")]
        end
        
        subgraph Monitoreo [Monitoreo]
            PROM["Prometheus :9090"]
            GRAF["Grafana :3000"]
        end
    end

    FE -->|HTTP Requests| NGINX
    NGINX -->|/| FE
    NGINX -->|/api/usuarios/*| MSU
    NGINX -->|/api/productos/*| MSP
    NGINX -->|/api/pedidos/*| MSPE
    
    MSU --> DBU
    MSP --> DBP
    MSPE --> DBPE

    MSPE -->|Axios REST: valida existencia| MSU
    MSPE -->|Axios REST: obtiene precios reales| MSP
    
    PROM -->|Métricas scraping| MSU & MSP & MSPE
    GRAF -->|Visualiza| PROM
```

### 2.1 Principios Clave de Diseño
*   **Database-per-Service:** Cada microservicio tiene asignado su propio motor de base de datos MySQL independiente (`dbUsuarios`, `dbProductos`, `dbPedidos`), garantizando el desacoplamiento de almacenamiento.
*   **Integridad Referencial Lógica:** Dado que las bases de datos están aisladas en contenedores separados, **no existen Foreign Keys físicas** en MySQL. La integridad de las relaciones (ej. asociar un pedido a un usuario real) se realiza programáticamente en el backend del microservicio de pedidos (`ms-pedidos`) consultando en tiempo real a los otros microservicios mediante llamadas REST (Axios) antes de realizar una inserción.
*   **Orquestación con Kubernetes (K8s):** Todos los componentes se ejecutan como contenedores Docker administrados y escalados dentro de un clúster local de Kubernetes (`Docker Desktop` o `Minikube`).

---

## 📌 3. DETALLE DE MICROSERVICIOS Y PERSISTENCIA

### 3.1 Microservicio de Usuarios (`ms-usuarios`)
*   **Puerto de ejecución:** `3001`
*   **Base de datos asociada:** `dbUsuarios` (Tabla `usuarios`)
*   **Responsabilidades:** Registrar cuentas, validar inicios de sesión, listar clientes y eliminar registros de usuarios.
*   **Endpoints clave:**
    *   `POST /api/usuarios/registro`: Crea un nuevo usuario y por defecto le asigna el rol `Cliente`. Evita duplicidad de correo controlando la excepción `ER_DUP_ENTRY`.
    *   `POST /api/usuarios/login`: Compara credenciales y devuelve el perfil del usuario excluyendo el campo de la contraseña.
    *   `GET /api/usuarios`: Devuelve los usuarios con rol distinto a `admin`.
    *   `GET /api/usuarios/:id`: Endpoint de consumo interno para verificar la existencia de un usuario.
    *   `DELETE /api/usuarios/:id`: Borrado permanente de la base de datos.

### 3.2 Microservicio de Productos (`ms-productos`)
*   **Puerto de ejecución:** `3002`
*   **Base de datos asociada:** `dbProductos` (Tabla `productos`)
*   **Responsabilidades:** Administrar el menú de comida, controlar los precios de venta e inhabilitar platos agotados.
*   **Endpoints clave:**
    *   `GET /api/productos`: Lista todo el catálogo de platos.
    *   `GET /api/productos/:id`: Endpoint de consumo interno para obtener el precio y la disponibilidad real de un plato por su ID.
    *   `POST /api/productos`: Crea un nuevo producto (disponible por defecto).
    *   `PUT /api/productos/:id/disponibilidad`: Cambia el estado de disponibilidad del producto.
    *   `DELETE /api/productos/:id`: Elimina permanentemente un producto.

### 3.3 Microservicio de Pedidos (`ms-pedidos`)
*   **Puerto de ejecución:** `3003`
*   **Base de datos asociada:** `dbPedidos` (Tablas `pedidos` y `pedido_detalles`)
*   **Responsabilidades:** Procesar compras, calcular facturación consolidada, registrar líneas de detalles y rastrear el estado del pedido.
*   **Endpoints clave:**
    *   `POST /api/pedidos`: Endpoint que procesa el carrito. Realiza las llamadas REST internas para validar al usuario y cada plato del carrito antes de persistir los datos.
    *   `GET /api/pedidos`: Lista todos los pedidos del restaurante. Realiza composición de datos (*API Composition*) consultando por API el nombre del cliente y los nombres de los platos para estructurar la respuesta.
    *   `GET /api/pedidos/usuario/:id_usuario`: Devuelve el historial de pedidos de un cliente específico.
    *   `PUT /api/pedidos/:id`: Actualiza el estado de preparación de un pedido.
    *   `DELETE /api/pedidos/:id`: Borra un pedido eliminando de forma secuencial sus registros asociados en `pedido_detalles` y luego en `pedidos`.

---

## 📌 4. CAPA DE PRESENTACIÓN (FRONTEND)

El frontend se localiza en la carpeta `capasFront/`. Se estructura como una aplicación de una sola página (SPA) construida con HTML5 plano, Bootstrap 5 (para diseño responsive y componentes visuales) y Vanilla JavaScript.

### 4.1 Páginas del Sistema
*   `index.html` (Menú): Consume `GET /api/productos` para mostrar los platos disponibles en formato de cuadrícula. Los platos añadidos se guardan localmente en un array.
*   `login.html` y `registro.html`: Formularios de autenticación y creación de cuenta que se comunican con `/api/usuarios/*`.
*   `pedidos.html` (Carrito): Permite al usuario previsualizar su selección, elegir un método de pago de simulacro y confirmar la compra.
*   `historial.html` (Historial de compras): Muestra la lista de pedidos del usuario autenticado con sus detalles.
*   `admin.html` (Panel de Control): Panel unificado para administradores y staff para el control de pedidos, platos y usuarios.

### 4.2 Estado Local y Comunicación
*   **Fetch API:** El frontend utiliza llamadas `fetch` asíncronas dirigidas al proxy inverso en el puerto 80.
*   **localStorage:** Almacena temporalmente la sesión del usuario (`usuario`) y el carrito de compras actual (`carrito`).
*   **Seguridad:** Las peticiones del checkout no confían en los precios ni en la disponibilidad del lado del cliente (`localStorage`), sino que el backend vuelve a validar toda la información a nivel de servidor.

---

## 📌 5. INFRAESTRUCTURA Y ORQUESTACIÓN (KUBERNETES)

El entorno se encuentra orquestado en contenedores ejecutándose en Kubernetes.

### 5.1 Servicios y Puertos Expuestos
Dentro del Namespace `microrestaurante` se configuran los siguientes servicios:
*   **`frontend-service` (LoadBalancer):** Proxy Nginx configurado en el puerto `80`. Redirige las solicitudes estáticas al frontend y actúa como un API Gateway proxying las peticiones `/api/*` al microservicio correspondiente. Mapeado al puerto `80` de `localhost`.
*   **`ms-usuarios-service` (NodePort):** Expone internamente el microservicio de usuarios en el puerto `3001`.
*   **`ms-productos-service` (NodePort):** Expone internamente el microservicio de productos en el puerto `3002`.
*   **`ms-pedidos-service` (NodePort):** Expone internamente el microservicio de pedidos en el puerto `3003`.
*   **`mysql-usuarios-service`, `mysql-productos-service`, `mysql-pedidos-service` (ClusterIP):** Servicios internos que exponen las instancias MySQL de cada base de datos en sus respectivos pods en el puerto `3306`.
*   **`prometheus-service` y `grafana-service` (LoadBalancer):** Exponen los paneles de monitoreo en los puertos `9090` y `30010` en `localhost`.

### 5.2 Configuración (ConfigMaps y Secrets)
*   **`microrestaurante-config` (ConfigMap):** Almacena las variables de entorno de comunicación interna, como `MS_USUARIOS_URL` (`http://ms-usuarios-service:3001`) y `MS_PRODUCTOS_URL` (`http://ms-productos-service:3002`).
*   **`mysql-secret` (Secret):** Almacena las contraseñas cifradas en base64 para la conexión a la base de datos (por defecto `0611`).

---

## 📌 6. TRAZABILIDAD COMPLETA DE UN PEDIDO (FLUJO DE DATOS)

A continuación se detalla el ciclo de vida completo de un pedido, desde la interacción del usuario hasta el procesamiento de datos interno:

```
[ Cliente ]  ---> 1. Clic "Confirmar y pagar" en pedidos.html
                  2. Petición POST /api/pedidos con id_usuario e items
                  
                               |
                               v
                     [ Nginx Proxy (Puerto 80) ]
                               |
                               v
                    [ ms-pedidos (Puerto 3003) ]
                               |
    +--------------------------+--------------------------+
    |                                                     |
    | 3. Axios: GET ms-usuarios:3001                      | 4. Axios: GET ms-productos:3002
    v                                                     v
[ ms-usuarios ] (Valida existencia de ID)             [ ms-productos ] (Consulta precio/disponibilidad)
    |                                                     |
    +--------------------------+--------------------------+
                               |
                               v
                    [ ms-pedidos (Puerto 3003) ]
                               |
                               +---> 5. Valida negocio (Precios coinciden, stock OK)
                               |
                               +---> 6. SQL INSERT cabecera en mysql-pedidos (dbPedidos)
                               |
                               +---> 7. SQL INSERT filas en mysql-pedidos (dbPedidos)
                               |
                               v
[ Cliente ]  <--- 8. Respuesta 201 y vaciado de carrito en localStorage
```

1.  **Inicio en el Cliente (Frontend):** El usuario pulsa "Confirmar y Pagar" en `pedidos.html`. JavaScript extrae del `localStorage` el ID del usuario (`id_usuario`), el listado del carrito (`productos`) y el total de la compra. Realiza una llamada `POST` a `/api/pedidos`.
2.  **Ruteo por Nginx:** La petición llega al puerto 80 del proxy de Nginx, el cual identifica la ruta `/api/pedidos` y la redirige al servicio de Kubernetes `ms-pedidos-service` en el puerto `3003`.
3.  **Validación del Comprador:** `ms-pedidos` detiene la inserción. Envía una consulta síncrona mediante **Axios** a `http://ms-usuarios-service:3001/api/usuarios/[ID_USUARIO]`. Si el microservicio responde exitosamente (200), se valida la existencia del cliente.
4.  **Validación de Menú y Precios:** Para cada ítem del carrito, `ms-pedidos` realiza una consulta síncrona con **Axios** a `http://ms-productos-service:3002/api/productos/[ID_PRODUCTO]`. Obtiene el precio del plato directo de la base de datos real para recalcular la orden e ignora cualquier manipulación en los precios enviados por el cliente.
5.  **Persistencia en Base de Datos:** Si las validaciones son exitosas:
    *   Ejecuta una inserción SQL en la tabla `pedidos` de `dbPedidos` para la cabecera (generando el ID de pedido con estado inicial `Pendiente`).
    *   Itera los productos e inserta los registros correspondientes en la tabla `pedido_detalles` de `dbPedidos` asociándolos al ID de pedido.
6.  **Confirmación y Notificación:** `ms-pedidos` responde con un status `201` al frontend. El frontend vacía el carrito en `localStorage` y redirige al usuario a `historial.html` para el seguimiento del pedido.
7.  **Preparación y Entrega (Cocina):** Un operario de cocina o administrador visualiza la orden en `admin.html`. Al actualizar el estado del pedido, se realiza un `PUT` a `/api/pedidos/:id` cambiando su estado. El backend modifica la base de datos de pedidos, permitiendo la monitorización visual del flujo culinario hasta la entrega física del plato.
