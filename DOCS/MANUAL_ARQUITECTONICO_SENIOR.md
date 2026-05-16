# 🏛️ DOCUMENTO TÉCNICO DE ARQUITECTURA - PROYECTO RESTAURANTE
**Nivel: Senior Technical Analyst**

Este documento proporciona un análisis exhaustivo y en profundidad de la arquitectura, infraestructura y código del "MicroRestaurante". Está diseñado para entregar una comprensión total del sistema, sus flujos y sus componentes, apto para consumo por equipos de ingeniería o IAs generadoras de documentación.

---

## 1. 📖 Descripción General del Proyecto

*   **Propósito del sistema:** El sistema "MicroRestaurante" es una plataforma digital de gestión gastronómica que permite a los clientes registrarse, visualizar un menú en tiempo real, armar un carrito de compras y emitir pedidos. Además, cuenta con módulos administrativos para la gestión de productos, inventario (disponibilidad) y control de estados de preparación de los pedidos.
*   **Problema que resuelve:** El proyecto fue construido como una modernización de un sistema monolítico, buscando solventar problemas de acoplamiento de código dividiendo las responsabilidades lógicas del negocio (Usuarios, Productos, Pedidos) en sub-entidades autónomas, logrando un código tolerante a fallos locales.
*   **Tipo de aplicación:** Es una aplicación híbrida. El **Frontend** actúa como una Single Page Application (SPA) funcional montada con HTML/Vanilla JS y Bootstrap. El **Backend** es un sistema distribuido fundamentado en la arquitectura de **Microservicios**.

---

## 2. 🏗️ Arquitectura del Sistema

*   **Tipo de arquitectura:** Arquitectura Distribuida basada en **Microservicios Independientes** con un Gateway implícito desde el cliente (Navegador).
*   **Estructura:** El proyecto mantiene sus capas desacopladas físicamente en redes locales virtuales. El cliente demanda archivos estáticos de un servidor web tradicional y posteriormente interactúa de manera directa con múltiples APIs REST correspondientes a cada dominio del negocio.
*   **Tecnologías utilizadas:**
    *   **Frontend:** HTML5, CSS3, JavaScript Vanilla (Fetch API), Bootstrap 5 (CDN).
    *   **Backend:** Node.js, Express.js.
    *   **Comunicaciones / Librerías:** Axios (para peticiones Servidor-a-Servidor), CORS, Morgan (Loggers).
    *   **Base de Datos:** MySQL (MySQL2 driver con arquitectura de Promesas).
*   **Comunicación entre componentes:**
    *   *Frontend a Microservicio:* HTTP/1.1 REST vía protocolo `fetch()`. Enlace asíncrono.
    *   *Microservicio a Microservicio:* Comunicación Síncrona a través de REST utilizando la librería interna `Axios` a través de IPs privadas.

---

## 3. 🌐 Infraestructura

La infraestructura está totalmente aislada (Virtualización de entorno de desarrollo) provisionada como "Infrastructure as Code" (IaC) a través de Vagrant.

*   **Hipervisor:** VMware Desktop ejecutado en un Host Mac (M-Series / Apple Silicon).
*   **Múltiples Máquinas Virtuales (VMs):** Se usan 3 servidores Ubuntu 22.04 ARM optimizados (`spox/ubuntu-arm`). Están configurados sin interfaz gráfica (`v.gui = false`).
*   **Recursos por máquina:** Cada servidor tiene asignado `1024 MB` (1GB de RAM) y `2 CPUs`, balanceando carga sin consumir el host.
*   **Redes y Gateways:** Comunican a través de una Private Network virtual de Vagrant (`192.168.100.X`).
*   **Distribución y Responsabilidad de Nodos:**
    1.  **`servidorUsuarios` (`192.168.100.2`):** Hospeda el proceso de Node.js de gestión de identidades y su propio motor de base de datos MySQL local (`dbUsuarios`). Expuesto hacia el host en el puerto `3001`.
    2.  **`servidorMenu` (`192.168.100.3`):** Ejecuta el servidor estático (Apache2) mapeado al puerto `8080`, hospeda el Microservicio de Productos (puerto `3002`) y su base local MySQL (`dbProductos`).
    3.  **`servidorPedidos` (`192.168.100.4`):** Ejecuta el Microservicio de procesamiento de ventas y su base local MySQL (`dbPedidos`). Expuesto hacia el host en el puerto `3003`.

---

## 4. 🧩 Microservicios (Backend)

Los dominios de lógica de negocio han sido rigurosamente separados:

1.  **`MS-USUARIOS` (Puerto 3001 | VM: 192.168.100.2)**
    *   *Responsabilidad:* Autenticación (Login), Registro de clientes, Control de Accesos (Roles - Admin/Cliente), gestión de eliminaciones PII.
    *   *Dependencias Internas:* Ninguna. Es un microservicio puro.
    *   *Conexión Base de Datos:* Aislada a `dbUsuarios`.

2.  **`MS-PRODUCTOS` (Puerto 3002 | VM: 192.168.100.3)**
    *   *Responsabilidad:* Gestión del menú (CRUD de productos), fijación de precios inmutables, gestión de inventario en tiempo real (Disponible/Agotado).
    *   *Dependencias Internas:* Ninguna. Provee datos al sistema global.
    *   *Conexión Base de Datos:* Aislada a `dbProductos`.

3.  **`MS-PEDIDOS` (Puerto 3003 | VM: 192.168.100.4)**
    *   *Responsabilidad:* Orquesta las transacciones ("Checkout") de carritos y las guarda, enlaza la historia clínica del pedido, altera estados ('Pendiente' a 'Entregado').
    *   *Dependencias Internas:* **CRÍTICO**. Requiere para existir de los otros 2 MS. Se comunica con ellos vía peticiones REST (Axios de servidor a servidor). El MS pide confirmación a Usuario para verificar existencia e identidad, y pide el costo exacto del artículo a Producto, antes de guardar el pedido. No confía en los datos del Frontend.

---

## 5. 🗄️ Base(s) de Datos

*   **Tipo de Base de Datos:** Relacional (MySQL - InnoDB).
*   **Aislamiento Físico y Lógico:** Cumpliendo los dictámenes de microservicios absolutos, cada VM aloja físicamente su propio motor de MySQL.
    *   **VM1 (`.2`):** `dbUsuarios`: Tablas `usuarios`.
    *   **VM2 (`.3`):** `dbProductos`: Tablas `productos`.
    *   **VM3 (`.4`):** `dbPedidos`: Tablas `pedidos` y `pedido_detalles`.
    *   `dbUsuarios`: Tablas `usuarios`.
    *   `dbProductos`: Tablas `productos`.
    *   `dbPedidos`: Tablas `pedidos` y `pedido_detalles`.
*   **Integridad y Relaciones:** Por diseño de microservicios, **no existen Foreign Keys duras (a nivel MySQL)** entre esquemas. La integridad referencial (ej: que un ID de usuario de un pedido corresponda a alguien real) se garantiza programáticamente, mediante lo que se conoce como "Integridad Eventual" implementada en los controladores de Node.js (Validación vía Axios antes del INSERT).

---

## 6. 🔄 Flujo Completo del Sistema

El flujo completo transcurre a lo largo de redes locales inter-nodales:

1.  **Carga del entorno:** El navegador del usuario golpea `http://localhost:8080/`. El servidor Apache (VM2) contesta entregando el DOM prefabricado y la lógica Client-Side asociada.
2.  **Generación de Catálogo (Frontend):** Al cargar la pantalla, el `<script>` genera un evento de red `fetch` (GET) al Endpoint `http://localhost:3002/api/productos`. `MS-Productos` revisa la BD, devuelve el JSON e inyecta las Cards de comida al HTML a nivel DOM.
3.  **Interacción de Compra:** El usuario hace Login (`fetch POST: 3001`). Su sesión inicia. Inserta platos al Frontend (Operación local offline mediante el `localStorage` nativo del navegador).
4.  **Ejecución (Checkout):** El cliente hace clic en Pagar.
5.  **Recepción y Orquestación Backend:** El frontend empaqueta los items locales y dispara el payload con `fetch POST` a `http://localhost:3003/api/pedidos`.
6.  **Validación Server-Side (Cruce de Microservicios):**
    *   El `MS-Pedidos` suspende la orden. Llama a `Axios(GET)` hacia `http://192.168.100.2:3001` pidiendo permiso (¿Existe el User-ID que intenta comprar?).
    *   El `MS-Pedidos` entra a un Bucle. Por cada plato en carrito, llama a `Axios(GET)` hacia `http://192.168.100.3:3002`. Solicita el PRECIO exacto (y la existencia abstracta del producto) de la DB para evitar hackeos en el payload HTTP del cliente.
    *   Solo tras un `Promise.all` satisfactorio, el `MS-Pedidos` hace Commit de las filas dentro de la tabla en `dbPedidos`.

---

## 7. 📊 Diagramas del Sistema Obligatorios

*Nota: Los diagramas se encuentran provistos en notación Mermaid. La mayoría de los visores Markdown modernos soportan el renderizado nativo de este formato.*

### 7.1. Diagrama de Arquitectura de Infraestructura (Nodos)

```mermaid
flowchart TB
    Cliente(("👤 Cliente (Navegador Mac)"))
    
    subgraph Host["💻 Entorno Host (Apple Silicon Virtualización)"]
        subgraph RedVirtual["Subred Privada Interna (192.168.100.0/24)"]
            
            subgraph VM1["VM 1: servidorUsuarios (100.2)"]
                MS_U[("🚀 MS-Usuarios\nNode.js - Port: 3001")]
                MYSQL_U[("🛢️ MySQL\ndbUsuarios: 3306")]
            end
            
            subgraph VM2["VM 2: servidorMenu (100.3)"]
                APACHE["🗂️ Apache Web\nPort: 80"]
                MS_P[("🚀 MS-Productos\nNode.js - Port: 3002")]
                MYSQL_P[("🛢️ MySQL\ndbProductos: 3306")]
            end
            
            subgraph VM3["VM 3: servidorPedidos (100.4)"]
                MS_PED[("🚀 MS-Pedidos\nNode.js - Port: 3003")]
                MYSQL_PED[("🛢️ MySQL\ndbPedidos: 3306")]
            end
            
        end
    end

    Cliente -- "1. GET HTML/Estáticos\n(Port FW 8080)" --> APACHE
    Cliente -- "2. API Requests\nAuth" --> MS_U
    Cliente -- "3. API Requests\nMenú" --> MS_P
    Cliente -- "4. API Requests\nCheckout" --> MS_PED

    MS_U -. "Conexión Interna\n(localhost)" .-> MYSQL_U
    MS_P -. "Conexión Interna\n(localhost)" .-> MYSQL_P
    MS_PED -. "Conexión Interna\n(localhost)" .-> MYSQL_PED
```

### 7.2. Diagrama de Interacción entre Microservicios y Flujo de Datos (Checkout)

```mermaid
sequenceDiagram
    participant C as 👤 Cliente Frontend
    participant P as 🚀 MS-Pedidos (.4:3003)
    participant U as 🚀 MS-Usuarios (.2:3001)
    participant M as 🚀 MS-Productos (.3:3002)
    participant DB as 🛢️ dbPedidos

    Note over C,DB: Flujo Crítico: Creación de Orden
    C->>P: POST /api/pedidos (id_usuario, items[])
    activate P
    
    P->>U: Axios GET /api/usuarios/{id}
    U-->>P: Status 200 OK (Usuario Válido)
    
    loop Validación por cada Producto
        P->>M: Axios GET /api/productos/{id_prod}
        M-->>P: Retorna objeto real {precio, existencia}
    end
    
    Note over P: MS-Pedidos toma Control de Precios
    P->>DB: INSERT INTO pedidos (Cabecera)
    DB-->>P: insertId
    
    P->>DB: INSERT INTO pedido_detalles (Filas)
    
    P-->>C: Response 201 (Pedido Creado Exitosamente)
    deactivate P    
```

---

## 8. 🔗 Dependencias Críticas e Integraciones

*   **Externas al Sistema:**
    *   **CDN de Fuentes e Imágenes:** Fuentes como *Playfair Display* o *Poppins* enrutadas desde Google Fonts y recursos de imágenes desde `Unsplash` o `placehold.co`. Las desconexiones de red impiden el renderizado gráfico.
    *   **Línea Frontend:** CDN De `Bootstrap@5.3.0`.
*   **Internas al Framework:**
    *   Paquete NPM `mysql2/promise` (Indispensable para el manejo asíncrono correcto de conexiones con el protocolo de base de datos nativo).
    *   Paquete NPM `axios` (Indispensable para las tripas de MS-Pedidos de manera síncrona/esperable).

---

## 9. ⚠️ Puntos Críticos del Sistema (Alertas de Diseño)

1.  **Cuello de Botella Computacional (El problema de la Rehidratación de Datos - N+1 Query):**
    En el backend de `MS-Pedidos`, el endpoint `GET /api/pedidos` (Listar para el Admin), realiza una query a la base y *luego* hace un bucle enorme donde para **cada pedido**, y para **cada detalle del pedido**, dispara peticiones REST (Axios) a `MS-Usuarios` y `MS-Productos` solo para leer el string del "Nombre del Cliente" y el objeto string del "Nombre del Platillo". Esto significa que si un Admin pide el historial de 1,000 pedidos, la máquina internamente inundará la red con múltiples miles de Requests REST HTTP en ráfaga. **Solución a Futuro:** Crear eventos/Colas (Ej. RabbitMQ/Kafka) para des-normalizar y replicar en la base de datos de pedidos los nombres reales en el momento en que se genera la creación. Funciona muy bien para fines de test, pero no aguantaría asincrónica con alto tráfico de red en un ambiente real concurrido.
2.  **Mantenimiento Operativo Distribuido:**
    Pese a haber eliminado el SPOF físico al separar bases de datos a cada VM, la orquestación actual es muy volátil. Si VM1 (Usuarios) se reinicia por parche del SO, `MS-Pedidos` lanzará excepciones críticas completas en lugar de degradarse elegantemente.
3.  **Seguridad (Almacenamiento de Estado del Cliente):**
    Almacenar el rol administrativo (`localStorage.setItem('usuario')`) y los artículos financieros pre-venta (el carrito) en LocalStorage permite su edición en memoria si el usuario maneja Inspect Element y la consola DevTools. Ha sido parchado parcialmente porque el Checkout ignora los precios del Local Storage y pide directamente confirmación al Microservicio en base; sin embargo, no el ID en sí mismo, propicio para suplantación de orden entre iguales si no se establece un sistema JWT (JSON Web Tokens).

---

## 10. 🎯 Resumen Técnico Final

La plataforma es un sistema multi-hilo emulado sobre infraestructura virtual con desacoplamiento intencional orientada y lista para entornos **Cloud-Native**. Al mover la responsabilidad computacional en bloques divididos por el peso del modelo de dominio del negocio (Usuarios por un lado, Inventario por otro, y Transacciones Orquestadas al final), se consolida una resiliencia algorítmica donde se facilita el mantenimiento, pues un componente caído, si bien afecta un flujo operativo, permite a los clientes de las otras características seguir operando parcialmente; y los microservicios negocian resoluciones asíncronas para proveer experiencias predecibles dentro el contexto HTTP universal.
---

## 💡 ANEXO: Sincronización de Entornos y Datos (Troubleshooting)
Debido al aislamiento físico de cada Microservicio en su propia VM:
1.  **Persistencia Local**: Cada microservicio opera sobre el `localhost` de su propia máquina. Los datos registrados en una máquina (ej. `servidorMenu`) no son visibles para otra (ej. `servidorUsuarios`) a menos que sea vía API REST/Axios.
2.  **Estado Inicial**: Al desplegar en VMs nuevas o limpiar el entorno, es imperativo ejecutar los scripts `setup_db_*.js` en su respectivo nodo. 
3.  **Identidad**: El usuario administrativo maestro está definido globalmente como `admin@restaurante.com` / `admin123`.
