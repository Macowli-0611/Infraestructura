# 📖 DOCUMENTACIÓN TÉCNICA COMPLETA — SISTEMA MICRORESTAURANTE

> **Versión:** 1.0  
> **Fecha:** Abril 2026  
> **Autor:** Documentación generada a partir del análisis exhaustivo del código fuente  
> **Nivel:** Profesional — Universidad / Empresa

---

# 📌 1. CONTEXTO DEL PROBLEMA

## 1.1 Descripción del Problema

El sistema **MicroRestaurante** resuelve la necesidad de un restaurante de gestionar de forma digital y distribuida tres procesos críticos de su operación:

1. **Gestión de usuarios y autenticación:** El restaurante necesita registrar clientes, diferenciar roles (cliente, staff, administrador) y controlar el acceso a diferentes áreas del sistema.
2. **Gestión del menú de productos:** El administrador debe poder crear, publicar, habilitar/deshabilitar y eliminar platos del menú en tiempo real, mientras los clientes ven únicamente los disponibles.
3. **Gestión de pedidos:** Los clientes deben poder armar un carrito de compras, confirmar su pedido, y el staff/admin debe poder ver los pedidos entrantes, actualizar su estado (Pendiente → En preparación → Listo → Entregado) y eliminar registros.

## 1.2 Contexto del Negocio

El dominio es un **restaurante** que ofrece pedidos en línea. Los actores del sistema son:

| Actor | Rol | Capacidades |
|-------|-----|-------------|
| **Cliente** | `cliente` | Registrarse, iniciar sesión, ver menú, agregar platos al carrito, confirmar pedido, ver historial de pedidos |
| **Staff** | `staff` | Iniciar sesión, ver pedidos entrantes, actualizar estado de pedidos |
| **Administrador** | `admin` | Todo lo anterior + crear staff, gestionar menú (crear/eliminar platos, cambiar disponibilidad), gestionar usuarios (listar/eliminar) |

## 1.3 Motivaciones de la Arquitectura

La arquitectura de **microservicios distribuidos** fue motivada por:

1. **Aislamiento de responsabilidades:** Cada dominio funcional (usuarios, productos, pedidos) opera de forma independiente, lo que permite modificar uno sin afectar a los demás.
2. **Escalabilidad independiente:** Si el módulo de pedidos recibe más carga, solo esa máquina virtual necesita más recursos.
3. **Simulación de entorno empresarial real:** El uso de múltiples máquinas virtuales Vagrant simula un despliegue distribuido en servidores reales, lo que es un ejercicio académico de alto valor formativo.
4. **Tolerancia a fallos parcial:** Si el servicio de productos cae, el de usuarios sigue operando (aunque los pedidos que dependen de ambos se verán afectados).
5. **Práctica de comunicación inter-servicios:** El sistema implementa comunicación REST síncrona entre microservicios mediante Axios, lo que refleja patrones reales de arquitectura distribuida.

---

# 📌 2. REQUERIMIENTOS FUNCIONALES

## 2.1 Módulo de Usuarios (`ms-usuarios`)

| ID | Requerimiento | Descripción Detallada |
|----|--------------|----------------------|
| RF-U01 | Registro de usuario | El sistema permite registrar nuevos usuarios proporcionando nombre, email, contraseña y opcionalmente teléfono. El rol se asigna automáticamente como `'Cliente'` por defecto. El email debe ser único (restricción `UNIQUE` en la base de datos). Si se intenta registrar un email duplicado, el sistema devuelve error con código `ER_DUP_ENTRY`. |
| RF-U02 | Inicio de sesión (Login) | El sistema autentica usuarios verificando email y contraseña contra la base de datos. La comparación de contraseñas se realiza en texto plano (`usuario.password === password`). Al autenticarse correctamente, se retorna el objeto usuario sin el campo password (desestructuración). |
| RF-U03 | Listar usuarios | El administrador puede obtener la lista completa de usuarios del sistema, excluyendo a otros administradores (`WHERE rol != "admin"`). Se retornan los campos: id, nombre, email, rol, telefono. |
| RF-U04 | Obtener usuario por ID | El sistema permite consultar un usuario específico por su identificador numérico. Se usa para la validación cruzada desde el microservicio de pedidos. |
| RF-U05 | Eliminar usuario | El administrador puede eliminar cualquier usuario del sistema mediante su ID. La eliminación es permanente (DELETE en base de datos). |
| RF-U06 | Registrar staff | El administrador puede crear usuarios con rol `'staff'` desde el panel de administración, otorgándoles acceso al panel de gestión de pedidos. |

## 2.2 Módulo de Productos (`ms-productos`)

| ID | Requerimiento | Descripción Detallada |
|----|--------------|----------------------|
| RF-P01 | Listar productos | El sistema retorna todos los productos almacenados en la base de datos. En el frontend del cliente, se filtran para mostrar solo los disponibles (`disponible === 1`). |
| RF-P02 | Obtener producto por ID | Permite consultar un producto individual por su ID. Este endpoint es consumido internamente por el MS-Pedidos para enriquecer la información de los detalles de pedido con el nombre y precio del producto. |
| RF-P03 | Crear producto | El administrador puede dar de alta nuevos platos proporcionando: nombre, precio, descripción e imagen_url. El campo `disponible` se establece en `1` por defecto. |
| RF-P04 | Cambiar disponibilidad | El administrador puede alternar la disponibilidad de un plato entre activo (`1`) e inactivo (`0`). Los platos inactivos no se muestran en el menú del cliente. |
| RF-P05 | Eliminar producto | El administrador puede eliminar permanentemente un plato del menú. |

## 2.3 Módulo de Pedidos (`ms-pedidos`)

| ID | Requerimiento | Descripción Detallada |
|----|--------------|----------------------|
| RF-Pe01 | Listar todos los pedidos | El staff/admin puede ver todos los pedidos del sistema, enriquecidos con el nombre del cliente (consultado vía REST al MS-Usuarios) y los nombres de los productos de cada detalle (consultados vía REST al MS-Productos). |
| RF-Pe02 | Historial por usuario | Cada cliente puede ver exclusivamente sus propios pedidos, filtrados por su `id_usuario`. Los detalles incluyen nombres de productos enriquecidos. |
| RF-Pe03 | Crear pedido | El cliente confirma su carrito, que se convierte en un pedido. El proceso: (1) valida que el usuario existe vía REST contra MS-Usuarios, (2) inserta la cabecera del pedido con estado `'Pendiente'`, (3) por cada producto del carrito, valida su existencia y obtiene precio vía REST contra MS-Productos, y (4) inserta cada línea de detalle. |
| RF-Pe04 | Actualizar estado | El staff/admin puede cambiar el estado de un pedido entre: `Pendiente`, `En preparación`, `Listo`, `Entregado`, `Cancelado`. |
| RF-Pe05 | Eliminar pedido | El admin puede eliminar un pedido y todos sus detalles asociados. La eliminación sigue el orden correcto: primero los detalles (`pedido_detalles`), luego la cabecera (`pedidos`). |

---

# 📌 3. ARQUITECTURA DEL SISTEMA

## 3.1 Tipo de Arquitectura

El sistema implementa una **arquitectura de microservicios distribuidos** con las siguientes características:

- **Patrón arquitectónico:** Microservicios con comunicación REST síncrona
- **Patrón interno de cada microservicio:** MVC (Model-View-Controller) sin vista (la vista es el frontend separado)
- **Distribución física:** Cada microservicio se despliega en una máquina virtual independiente gestionada por Vagrant con VMware Desktop como proveedor
- **Base de datos:** Cada microservicio posee su propia base de datos MySQL local (Database-per-Service pattern)
- **Frontend:** Aplicación web estática HTML+JS servida por Apache en el servidor central (servidorMenu)

## 3.2 Componentes del Sistema

### 🖥️ Frontend (`capasFront/`)
- **Tecnología:** HTML5, CSS3, JavaScript vanilla, Bootstrap 5.3
- **Ubicación:** Servido por Apache2 en `servidorMenu` (192.168.100.3:80, mapeado a localhost:8080)
- **Páginas:** 6 páginas HTML que conforman la interfaz completa del sistema
- **Comunicación:** Llamadas REST directas usando `fetch()` API nativa del navegador

### ⚙️ MS-Usuarios (`ms-usuarios/`)
- **Tecnología:** Node.js + Express 5.2
- **Puerto:** 3001
- **Base de datos:** MySQL — `dbUsuarios` (local en 192.168.100.2)
- **VM:** `servidorUsuarios` (192.168.100.2)
- **Responsabilidad:** Autenticación, registro y gestión de usuarios

### ⚙️ MS-Productos (`ms-productos/`)
- **Tecnología:** Node.js + Express 5.2
- **Puerto:** 3002
- **Base de datos:** MySQL — `dbProductos` (local en 192.168.100.3)
- **VM:** `servidorMenu` (192.168.100.3)
- **Responsabilidad:** Gestión del catálogo de platos del menú

### ⚙️ MS-Pedidos (`ms-pedidos/`)
- **Tecnología:** Node.js + Express 5.2
- **Puerto:** 3003
- **Base de datos:** MySQL — `dbPedidos` (local en 192.168.100.4)
- **VM:** `servidorPedidos` (192.168.100.4)
- **Responsabilidad:** Gestión de pedidos, detalles y estados

### 🗄️ Bases de Datos
- **Motor:** MySQL (accesible vía `mysql2/promise`)
- **Patrón:** Database-per-Service — cada microservicio mantiene su propia base de datos aislada
- **Credenciales:** `root` / `0611` (configuración de desarrollo)
- **Connection pooling:** Cada servicio usa `mysql2.createPool()` con `connectionLimit: 10`

### 🖥️ Máquinas Virtuales

| VM | Hostname | IP Privada | Servicios | Puertos Mapeados |
|----|----------|-----------|-----------|-----------------|
| `servidorUsuarios` | servidorUsuarios | 192.168.100.2 | MS-Usuarios + MySQL (dbUsuarios) | 3001→3001 |
| `servidorMenu` | servidorMenu | 192.168.100.3 | Apache2 + MS-Productos + MySQL (dbProductos) | 80→8080, 3000→3000, 3002→3002 |
| `servidorPedidos` | servidorPedidos | 192.168.100.4 | MS-Pedidos + MySQL (dbPedidos) | 3003→3003 |

## 3.3 🔹 Diagrama Arquitectónico

```mermaid
graph TB
    subgraph "🌐 CLIENTE - Navegador Web"
        FE["capasFront/<br/>HTML + JS + Bootstrap 5"]
    end

    subgraph "VM1: servidorUsuarios<br/>192.168.100.2"
        MS_U["⚙️ MS-Usuarios<br/>Express :3001"]
        DB_U[("🗄️ dbUsuarios<br/>MySQL")]
        MS_U --> DB_U
    end

    subgraph "VM2: servidorMenu<br/>192.168.100.3"
        APACHE["🌐 Apache2<br/>:80 → :8080"]
        MS_P["⚙️ MS-Productos<br/>Express :3002"]
        DB_P[("🗄️ dbProductos<br/>MySQL")]
        APACHE --> FE_HOSTED["Frontend HTML"]
        MS_P --> DB_P
    end

    subgraph "VM3: servidorPedidos<br/>192.168.100.4"
        MS_PE["⚙️ MS-Pedidos<br/>Express :3003"]
        DB_PE[("🗄️ dbPedidos<br/>MySQL")]
        MS_PE --> DB_PE
    end

    FE -->|"fetch :3001<br/>POST /api/usuarios/login<br/>POST /api/usuarios/registro"| MS_U
    FE -->|"fetch :3002<br/>GET /api/productos"| MS_P
    FE -->|"fetch :3003<br/>POST /api/pedidos"| MS_PE

    MS_PE -->|"axios GET<br/>http://192.168.100.2:3001<br/>/api/usuarios/:id"| MS_U
    MS_PE -->|"axios GET<br/>http://192.168.100.3:3002<br/>/api/productos/:id"| MS_P

    style FE fill:#e8f5e9,stroke:#2e7d32
    style MS_U fill:#e3f2fd,stroke:#1565c0
    style MS_P fill:#fff3e0,stroke:#e65100
    style MS_PE fill:#fce4ec,stroke:#c62828
    style DB_U fill:#bbdefb,stroke:#1565c0
    style DB_P fill:#ffe0b2,stroke:#e65100
    style DB_PE fill:#f8bbd0,stroke:#c62828
```

### Diagrama ASCII Complementario

```
┌──────────────────────────────────────────────────────────────────────────┐
│                        🌐 NAVEGADOR DEL CLIENTE                        │
│                  (login.html, index.html, pedidos.html, ...)           │
└──────┬───────────────────────┬──────────────────────────┬───────────────┘
       │ fetch :3001            │ fetch :3002               │ fetch :3003
       ▼                        ▼                           ▼
┌──────────────────┐  ┌───────────────────┐  ┌──────────────────────────┐
│  VM1: 192.168.   │  │  VM2: 192.168.    │  │  VM3: 192.168.100.4      │
│  100.2           │  │  100.3            │  │                          │
│ ┌──────────────┐ │  │ ┌──────────────┐  │  │ ┌──────────────────────┐ │
│ │ MS-Usuarios  │ │  │ │ MS-Productos │  │  │ │ MS-Pedidos           │ │
│ │ Express:3001 │ │  │ │ Express:3002 │  │  │ │ Express:3003         │ │
│ └──────┬───────┘ │  │ └──────┬───────┘  │  │ └──┬──────────────┬────┘ │
│        │         │  │        │          │  │    │              │      │
│ ┌──────▼───────┐ │  │ ┌──────▼───────┐  │  │ ┌──▼────────┐    │      │
│ │ dbUsuarios   │ │  │ │ dbProductos  │  │  │ │ dbPedidos  │    │      │
│ │ MySQL        │ │  │ │ MySQL        │  │  │ │ MySQL      │    │      │
│ └──────────────┘ │  │ └──────────────┘  │  │ └───────────┘    │      │
└────────▲─────────┘  └────────▲──────────┘  └─────────────────┼──────┘
         │                     │                                │
         │  axios GET          │  axios GET                     │
         │  /api/usuarios/:id  │  /api/productos/:id            │
         └─────────────────────┴────────────────────────────────┘
              ← Comunicación inter-microservicios REST (Axios) →
```

---

# 📌 4. DISEÑO DEL SISTEMA

## 4.1 Organización en Capas

El sistema está organizado en una arquitectura de **tres capas lógicas** separadas físicamente:

### Capa 1: Presentación (Frontend)
- **Ubicación:** `capasFront/`
- **Tecnología:** HTML5 + JavaScript + CSS + Bootstrap 5.3
- **Responsabilidad:** Interfaz de usuario, interacción, validación básica del lado cliente, gestión de estado local mediante `localStorage`
- **Sin framework:** No utiliza React, Vue ni Angular; es JavaScript vanilla puro con `fetch()` para llamadas API

### Capa 2: Lógica de Negocio (Backend — Microservicios)
- **Ubicación:** `capasBack/ms-*/`
- **Tecnología:** Node.js + Express 5.2
- **Patrón interno:** MVC sin vista
  - **Routes:** Definen los endpoints HTTP y los mapean a funciones del controlador
  - **Controllers:** Contienen la lógica de negocio, validaciones y orquestación
  - **Models:** Encapsulan las consultas SQL y la comunicación con la base de datos
- **Middleware común:** `cors()`, `express.json()`, `morgan('dev')`

### Capa 3: Persistencia (Bases de Datos)
- **Ubicación:** MySQL local en cada VM
- **Acceso:** Pool de conexiones mediante `mysql2/promise`
- **Bases independientes:** `dbUsuarios`, `dbProductos`, `dbPedidos`

## 4.2 Flujo de Datos entre Frontend y Backend

```
┌─────────────┐     HTTP Request      ┌──────────┐     Función     ┌────────────┐     Query SQL     ┌──────┐
│  Frontend   │ ──────────────────────>│  Routes  │ ──────────────>│ Controller │ ────────────────>│ Model│
│  (fetch)    │                        │ (Router) │                │ (Lógica)   │                  │ (DB) │
└─────────────┘                        └──────────┘                └────────────┘                  └──────┘
       ▲                                                                                              │
       │                              HTTP Response (JSON)                                             │
       └──────────────────────────────────────────────────────────────────────────────────────────────┘
```

**Detalle del flujo:**

1. El **frontend** captura la acción del usuario (clic en botón, envío de formulario)
2. Se construye una petición HTTP con `fetch()` incluyendo método, headers y body JSON
3. La petición llega al **servidor Express** que la rutea según el path y método HTTP
4. El **Router** (`express.Router()`) delega al **Controller** correspondiente
5. El **Controller** ejecuta la lógica de negocio (validaciones, transformaciones)
6. El **Model** ejecuta la consulta SQL contra MySQL usando el pool de conexiones
7. El resultado sube de vuelta: Model → Controller → Response JSON → Frontend
8. El **frontend** procesa la respuesta, actualiza el DOM y/o `localStorage`

## 4.3 Comunicación entre Microservicios

La comunicación inter-servicios es **REST síncrona** mediante la librería **Axios** (versión 1.6.8):

| Origen | Destino | Protocolo | Propósito |
|--------|---------|-----------|-----------|
| MS-Pedidos | MS-Usuarios | `axios.get('http://192.168.100.2:3001/api/usuarios/:id')` | Validar existencia de usuario y obtener su nombre para el enriquecimiento de pedidos |
| MS-Pedidos | MS-Productos | `axios.get('http://192.168.100.3:3002/api/productos/:id')` | Validar existencia de producto y obtener nombre y precio para los detalles del pedido |

> **Importante:** Las URLs de comunicación inter-servicio usan las **IPs privadas de la red Vagrant** (`192.168.100.x`), no `localhost`. Esto es porque cada microservicio corre en una VM diferente y `localhost` se refiere a la propia máquina.

El patrón utilizado se conoce como **API Composition** — el MS-Pedidos actúa como orquestador que compone datos de múltiples servicios para entregar una respuesta enriquecida al frontend.

---

# 📌 5. DIAGRAMAS DE FLUJO DEL SISTEMA

## 5.1 Flujo de Registro de Usuario

```mermaid
sequenceDiagram
    actor C as Cliente
    participant FE as registro.html
    participant MSU as MS-Usuarios :3001
    participant DB as dbUsuarios

    C->>FE: Llena formulario (nombre, email, pass)
    FE->>FE: Validación frontend (campos vacíos, pass >= 4 chars)
    FE->>MSU: POST /api/usuarios/registro {nombre, email, password, rol}
    MSU->>MSU: Router → Controller.registro()
    MSU->>DB: INSERT INTO usuarios (nombre, email, password, telefono, rol)
    
    alt Email duplicado
        DB-->>MSU: Error ER_DUP_ENTRY
        MSU-->>FE: 400 {error: 'El correo ya está registrado'}
        FE-->>C: Alert de error
    else Éxito
        DB-->>MSU: OK (insertId)
        MSU-->>FE: 200 {mensaje: 'Usuario registrado con éxito'}
        FE-->>C: Alert éxito → Redirige a login.html
    end
```

## 5.2 Flujo de Login

```mermaid
sequenceDiagram
    actor C as Cliente/Admin/Staff
    participant FE as login.html
    participant MSU as MS-Usuarios :3001
    participant DB as dbUsuarios
    participant LS as localStorage

    C->>FE: Ingresa email y password
    FE->>FE: Validación (campos no vacíos)
    FE->>FE: localStorage.clear() — limpia sesión previa
    FE->>MSU: POST /api/usuarios/login {email, password}
    MSU->>DB: SELECT * FROM usuarios WHERE email = ?
    
    alt Usuario no encontrado
        DB-->>MSU: results = []
        MSU-->>FE: 401 {error: 'Usuario no encontrado'}
        FE-->>C: Alert error
    else Contraseña incorrecta
        DB-->>MSU: results = [usuario]
        MSU->>MSU: usuario.password !== password
        MSU-->>FE: 401 {error: 'Credenciales incorrectas'}
        FE-->>C: Alert error
    else Login exitoso
        DB-->>MSU: results = [usuario]
        MSU->>MSU: Excluye password del objeto
        MSU-->>FE: 200 {mensaje, usuario: {id, nombre, email, rol}}
        FE->>LS: Guarda JSON.stringify(usuario)
        
        alt rol = 'admin' o 'staff'
            FE-->>C: Redirige a admin.html
        else rol = 'cliente'
            FE-->>C: Redirige a index.html
        end
    end
```

## 5.3 Flujo de Compra / Pedido Completo

```mermaid
sequenceDiagram
    actor C as Cliente
    participant IDX as index.html
    participant PED as pedidos.html
    participant MSPe as MS-Pedidos :3003
    participant MSU as MS-Usuarios :3001
    participant MSP as MS-Productos :3002
    participant DBp as dbPedidos

    Note over C, IDX: FASE 1: Selección de platos
    IDX->>MSP: GET /api/productos
    MSP-->>IDX: Array de productos
    IDX->>IDX: Filtra disponible===1, renderiza cards
    C->>IDX: Clic "Llevar a la Mesa" (cantidad X)
    IDX->>IDX: Push al array carrito en localStorage

    Note over C, PED: FASE 2: Confirmación del pedido
    C->>PED: Navega a pedidos.html
    PED->>PED: Lee carrito y usuario de localStorage
    PED->>PED: Renderiza items con subtotales
    C->>PED: Clic "Ir a Pagar"
    PED->>PED: Muestra sección de método de pago
    C->>PED: Selecciona método → "Confirmar y Pagar"

    Note over PED, DBp: FASE 3: Procesamiento backend
    PED->>MSPe: POST /api/pedidos {id_usuario, total, productos}
    
    MSPe->>MSU: axios GET /api/usuarios/:id_usuario
    MSU-->>MSPe: 200 {usuario} — Validación OK
    
    MSPe->>DBp: INSERT INTO pedidos (id_usuario, total, 'Pendiente')
    DBp-->>MSPe: insertId = id_pedido

    loop Por cada producto del carrito
        MSPe->>MSP: axios GET /api/productos/:id_producto
        MSP-->>MSPe: 200 {producto} — obtiene precio real
        MSPe->>DBp: INSERT INTO pedido_detalles (id_pedido, id_producto, cantidad, precio)
    end
    
    MSPe-->>PED: 201 {mensaje: 'Pedido creado', id_pedido}
    PED->>PED: localStorage.removeItem('carrito')
    PED-->>C: Alert éxito → Redirige a historial.html
```

## 5.4 Flujo de Gestión de Pedidos (Admin/Staff)

```
┌──────────────┐     GET /api/pedidos      ┌───────────────┐
│  admin.html  │ ─────────────────────────>│  MS-Pedidos   │
│  (staff/     │                           │  :3003        │
│   admin)     │                           └───────┬───────┘
└──────────────┘                                   │
       ▲                                           │ Por cada pedido:
       │                                           │
       │    JSON enriquecido                       ├──> axios GET → MS-Usuarios → nombre_cliente
       │    [{id, cliente, detalles:               │
       │      [{nombre_producto, ...}],            └──> axios GET → MS-Productos → nombre_producto
       │      estado, total}]                              (por cada detalle)
       │                                           
       └───────────────────────────────────────────
       
       Admin cambia estado:
       PUT /api/pedidos/:id  {estado: 'En preparación'}
       → Controller → Model.updateEstado → MySQL UPDATE
```

---

# 📌 6. DOCUMENTACIÓN PASO A PASO

## 🔹 6.1 Infraestructura

### 6.1.1 Configuración de Máquinas Virtuales (Vagrant)

El archivo [Vagrantfile](file:///Users/usuario/Desktop/proyecto-restaurante/Vagrantfile) define la infraestructura completa. Se utiliza **Vagrant** con el proveedor **VMware Desktop** (requerido para Apple Silicon / Mac M4):

```ruby
# Vagrantfile — Líneas 4-10: Configuración global del proveedor
Vagrant.configure("2") do |config|
  config.vm.provider "vmware_desktop" do |v|
    v.gui = false          # Sin interfaz gráfica
    v.cpus = 2             # 2 CPUs por VM
    v.memory = 1024        # 1 GB RAM por VM
  end
```

**Box utilizado:** `spox/ubuntu-arm` — Imagen Ubuntu compatible con ARM64 (Apple Silicon).

**Trigger de limpieza automática** (líneas 17-23): Antes de `vagrant up` o `vagrant reload`, se eliminan automáticamente archivos `.lck` de VMware que pueden causar bloqueos:

```ruby
config.trigger.before [:up, :reload] do |trigger|
  trigger.info = "Limpiando archivos de bloqueo de VMware (.lck)..."
  trigger.ruby do |env, machine|
    require 'fileutils'
    Dir.glob(".vagrant/machines/**/*.lck").each { |d| FileUtils.rm_rf(d) }
  end
end
```

### 6.1.2 Configuración de Red

Se utiliza una **red privada** (`private_network`) con IPs estáticas:

| VM | IP Privada | Línea en Vagrantfile |
|----|-----------|---------------------|
| servidorUsuarios | 192.168.100.2 | Línea 28 |
| servidorMenu | 192.168.100.3 | Línea 36 |
| servidorPedidos | 192.168.100.4 | Línea 46 |

La red privada permite que las VMs se comuniquen entre sí por IP directa, lo que es esencial para las llamadas Axios inter-servicio.

### 6.1.3 Puertos Mapeados (Port Forwarding)

Los puertos se mapean de guest (VM) a host (tu Mac) para acceso desde el navegador local:

| VM | Puerto Guest | Puerto Host | Servicio |
|----|-------------|-------------|----------|
| servidorUsuarios | 3001 | 3001 | MS-Usuarios (Express) |
| servidorMenu | 80 | 8080 | Apache2 (Frontend HTML) |
| servidorMenu | 3000 | 3000 | Reservado |
| servidorMenu | 3002 | 3002 | MS-Productos (Express) |
| servidorPedidos | 3003 | 3003 | MS-Pedidos (Express) |

### 6.1.4 Configuración del Servidor Web

El **servidorMenu** ejecuta **Apache2** para servir los archivos estáticos del frontend:

- Los archivos de `capasFront/` se despliegan en el directorio de Apache (generalmente `/var/www/html/`)
- Apache escucha en el puerto **80** de la VM, mapeado al **8080** del host
- Acceso: `http://localhost:8080/login.html`

### 6.1.5 Configuración de DNS

No se utiliza un servidor DNS formal. Sin embargo, los mensajes de log de los microservicios hacen referencia al dominio `microrestaurante.com`, que se configuraría manualmente en el archivo `/etc/hosts` del host:

```
127.0.0.1    microrestaurante.com
```

En la práctica, el acceso se realiza mediante `localhost` con los puertos mapeados.

### 6.1.6 Resumen de Puertos

```
Puerto 3001 → MS-Usuarios (Node.js/Express)
Puerto 3002 → MS-Productos (Node.js/Express)  
Puerto 3003 → MS-Pedidos (Node.js/Express)
Puerto 8080 → Apache2 sirviendo Frontend HTML (80 en la VM)
Puerto 3306 → MySQL (interno de cada VM, no expuesto al host directamente)
```

## 🔹 6.2 Backend

### 6.2.1 Instalación de Node.js

Cada VM requiere Node.js instalado. Los pasos típicos dentro de cada VM:

```bash
# Dentro de cada VM (vagrant ssh servidorUsuarios, etc.)
sudo apt update
sudo apt install -y nodejs npm
# o usando NVM para una versión más reciente:
curl -o- https://raw.githubusercontent.com/nvm-sh/nvm/v0.39.0/install.sh | bash
nvm install --lts
```

### 6.2.2 Configuración de Express

Cada microservicio sigue la misma estructura de inicialización. Ejemplo del MS-Usuarios ([index.js](file:///Users/usuario/Desktop/proyecto-restaurante/capasBack/ms-usuarios/index.js), líneas 1-20):

```javascript
const express = require('express');
const cors = require('cors');       // Permite peticiones cross-origin del frontend
const morgan = require('morgan');   // Logger de peticiones HTTP en consola
const usuarioRoutes = require('./routes/usuarioRoutes');

const app = express();

// Configuración de Middlewares
app.use(cors());            // Habilita CORS para todas las rutas
app.use(express.json());    // Parsea body JSON automáticamente
app.use(morgan('dev'));     // Log format: método, URL, status, tiempo

// Montaje de rutas en el prefijo /api/usuarios
app.use('/api/usuarios', usuarioRoutes);

// Escucha en todas las interfaces (0.0.0.0) para ser accesible desde fuera de la VM
const PORT = 3001;
app.listen(PORT, '0.0.0.0', () => {
    console.log(`Microservicio de USUARIOS corriendo en puerto ${PORT}`);
});
```

**Detalle importante:** `app.listen(PORT, '0.0.0.0')` — El binding a `0.0.0.0` es **crítico** porque de lo contrario Express solo escucharía en `127.0.0.1` y las peticiones externas (desde otras VMs o el host) serían rechazadas.

### 6.2.3 Dependencias del Proyecto

Archivo [package.json](file:///Users/usuario/Desktop/proyecto-restaurante/capasBack/package.json):

```json
{
  "dependencies": {
    "cors": "^2.8.6",      // Middleware CORS para Express
    "express": "^5.2.1",   // Framework web
    "morgan": "^1.10.1",   // Logger HTTP
    "mysql2": "^3.19.1",   // Driver MySQL con soporte Promise
    "axios": "^1.6.8"      // Cliente HTTP para llamadas inter-servicio
  }
}
```

### 6.2.4 Estructura de Microservicios

Cada microservicio sigue la misma estructura MVC:

```
ms-<nombre>/
├── index.js          ← Entry point: crea Express app, registra middlewares, monta rutas, listen
├── db.js             ← Configura pool de conexiones MySQL, verifica conexión al inicio
├── routes/
│   └── <nombre>Routes.js   ← Define endpoints HTTP, mapea a funciones del controller
├── controllers/
│   └── <nombre>Controller.js ← Lógica de negocio, validaciones, orquestación
└── models/
    └── <nombre>Model.js     ← Queries SQL parametrizadas, acceso a datos
```

### 6.2.5 Conexión a Bases de Datos

Cada microservicio tiene un archivo `db.js` que configura un **pool de conexiones**. Ejemplo de [ms-usuarios/db.js](file:///Users/usuario/Desktop/proyecto-restaurante/capasBack/ms-usuarios/db.js) (líneas 1-22):

```javascript
const mysql2 = require('mysql2/promise');

const pool = mysql2.createPool({
    host: 'localhost',           // Base de datos local en la misma VM
    user: 'root',
    password: '0611',
    database: 'dbUsuarios',
    waitForConnections: true,    // Espera si no hay conexiones disponibles
    connectionLimit: 10,         // Máximo 10 conexiones simultáneas
    queueLimit: 0                // Cola ilimitada de peticiones en espera
});

// Test de conexión al arrancar
pool.getConnection()
    .then(connection => {
        console.log("MS-USUARIOS: Conexión exitosa a dbUsuarios");
        connection.release();    // Devuelve la conexión al pool
    })
    .catch(err => {
        console.error("MS-USUARIOS: Error de conexión:", err.message);
    });

module.exports = pool;
```

**¿Por qué pool y no conexión directa?** Un pool de conexiones reutiliza conexiones existentes en lugar de crear una nueva por cada consulta, lo que mejora drásticamente el rendimiento bajo carga.

## 🔹 6.3 Base de Datos

### 6.3.1 Creación de Tablas

Existen tres scripts de setup independientes que se ejecutan una única vez en cada VM para inicializar la base de datos:

#### Base de datos `dbUsuarios` — [setup_db_usuarios.js](file:///Users/usuario/Desktop/proyecto-restaurante/capasBack/setup_db_usuarios.js) (líneas 16-33)

```sql
CREATE DATABASE IF NOT EXISTS dbUsuarios;

USE dbUsuarios;
CREATE TABLE IF NOT EXISTS usuarios (
    id INT AUTO_INCREMENT PRIMARY KEY,
    nombre VARCHAR(100) NOT NULL,
    email VARCHAR(100) UNIQUE NOT NULL,
    password VARCHAR(100) NOT NULL,
    telefono VARCHAR(20),
    rol VARCHAR(20) DEFAULT 'Cliente'
);

-- Admin por defecto (se crea o actualiza siempre)
REPLACE INTO usuarios (id, nombre, email, password, rol) 
VALUES (1, 'Admin', 'admin@restaurante.com', 'admin123', 'admin');
```

#### Base de datos `dbProductos` — [setup_db_productos.js](file:///Users/usuario/Desktop/proyecto-restaurante/capasBack/setup_db_productos.js) (líneas 16-32)

```sql
CREATE DATABASE IF NOT EXISTS dbProductos;

USE dbProductos;
CREATE TABLE IF NOT EXISTS productos (
    id INT AUTO_INCREMENT PRIMARY KEY,
    nombre VARCHAR(100) NOT NULL,
    precio DECIMAL(10,2) NOT NULL,
    descripcion TEXT,
    imagen_url VARCHAR(255),
    disponible TINYINT DEFAULT 1
);

-- Intento de migración desde una DB legacy (fallback seguro)
INSERT IGNORE INTO productos SELECT * FROM capasRestaurante.productos;
```

#### Base de datos `dbPedidos` — [setup_db_pedidos.js](file:///Users/usuario/Desktop/proyecto-restaurante/capasBack/setup_db_pedidos.js) (líneas 16-35)

```sql
CREATE DATABASE IF NOT EXISTS dbPedidos;

USE dbPedidos;
CREATE TABLE IF NOT EXISTS pedidos (
    id INT AUTO_INCREMENT PRIMARY KEY,
    id_usuario INT,
    total DECIMAL(10,2),
    estado ENUM('Pendiente', 'En preparación', 'Listo', 'Entregado', 'Cancelado'),
    fecha TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS pedido_detalles (
    id INT AUTO_INCREMENT PRIMARY KEY,
    id_pedido INT,
    id_producto INT,
    cantidad INT,
    precio_unitario DECIMAL(10,2)
);
```

### 6.3.2 Diagrama Entidad-Relación

```mermaid
erDiagram
    USUARIOS {
        INT id PK "AUTO_INCREMENT"
        VARCHAR nombre "NOT NULL"
        VARCHAR email "UNIQUE NOT NULL"
        VARCHAR password "NOT NULL"
        VARCHAR telefono
        VARCHAR rol "DEFAULT Cliente"
    }

    PRODUCTOS {
        INT id PK "AUTO_INCREMENT"
        VARCHAR nombre "NOT NULL"
        DECIMAL precio "NOT NULL"
        TEXT descripcion
        VARCHAR imagen_url
        TINYINT disponible "DEFAULT 1"
    }

    PEDIDOS {
        INT id PK "AUTO_INCREMENT"
        INT id_usuario "FK logica a usuarios.id"
        DECIMAL total
        ENUM estado "Pendiente En_preparacion Listo Entregado Cancelado"
        TIMESTAMP fecha "DEFAULT CURRENT_TIMESTAMP"
    }

    PEDIDO_DETALLES {
        INT id PK "AUTO_INCREMENT"
        INT id_pedido "FK logica a pedidos.id"
        INT id_producto "FK logica a productos.id"
        INT cantidad
        DECIMAL precio_unitario
    }

    USUARIOS ||--o{ PEDIDOS : "realiza"
    PEDIDOS ||--|{ PEDIDO_DETALLES : "contiene"
    PRODUCTOS ||--o{ PEDIDO_DETALLES : "aparece en"
```

> **Nota sobre las relaciones:** Las tablas no definen `FOREIGN KEY` constraints a nivel SQL porque los datos residen en **bases de datos diferentes en máquinas virtuales diferentes**. Las relaciones se mantienen de forma **lógica** a nivel de aplicación, y la integridad referencial se garantiza mediante las validaciones REST que realiza el MS-Pedidos (verifica existencia de usuario y producto antes de insertar).

## 🔹 6.4 Frontend

### 6.4.1 Conexión con el Backend

El frontend se comunica con los microservicios usando la **Fetch API** nativa del navegador. Las URLs base están definidas como constantes en cada archivo HTML:

```javascript
// En login.html y registro.html:
const URL_LOGIN = 'http://localhost:3001/api/usuarios/login';
const URL_REGISTRO = 'http://localhost:3001/api/usuarios/registro';

// En index.html (menú):
const URL_PRODUCTOS = 'http://localhost:3002/api/productos';

// En pedidos.html y historial.html:
const URL_PEDIDOS = 'http://localhost:3003/api/pedidos';

// En admin.html (panel de administración):
const URL_USUARIOS = 'http://localhost:3001/api/usuarios';
const URL_PRODUCTOS = 'http://localhost:3002/api/productos';
const URL_PEDIDOS = 'http://localhost:3003/api/pedidos';
```

### 6.4.2 Patrón de Llamadas API

Todas las llamadas siguen el mismo patrón usando `async/await`:

```javascript
// Patrón estándar de comunicación frontend → backend
async function llamarAPI() {
    try {
        const res = await fetch(URL_ENDPOINT, {
            method: 'POST',                              // o GET, PUT, DELETE
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ /* datos */ })         // Solo para POST/PUT
        });
        
        const data = await res.json();
        
        if (res.ok) {
            // Éxito: actualizar UI, redirigir, etc.
        } else {
            // Error controlado del servidor
            alert(data.error);
        }
    } catch (err) {
        // Error de red: el microservicio no responde
        alert("No se pudo conectar con el microservicio");
    }
}
```

### 6.4.3 Gestión de Estado con localStorage

El frontend gestiona el estado del usuario y del carrito mediante `localStorage`:

| Clave | Contenido | Usado en |
|-------|-----------|----------|
| `usuario` | `JSON.stringify({id, nombre, email, rol})` | Todas las páginas — sesión del usuario |
| `carrito` | `JSON.stringify([{id_producto, nombre, precio, cantidad}])` | index.html, pedidos.html — carrito de compras |

---

# 📌 7. ESTRUCTURA DEL PROYECTO

```
proyecto-restaurante/
│
├── Vagrantfile                          ← Definición de las 3 VMs (Vagrant + VMware)
├── DOCUMENTACION_TECNICA.md             ← Documentación técnica
│
├── capasFront/                          ← 🌐 CAPA DE PRESENTACIÓN (HTML estático)
│   ├── login.html                       ← Página de inicio de sesión
│   ├── registro.html                    ← Formulario de registro de clientes
│   ├── index.html                       ← Menú del restaurante (vista cliente)
│   ├── pedidos.html                     ← Carrito de compras y pago simulado
│   ├── historial.html                   ← Historial de pedidos del cliente
│   └── admin.html                       ← Panel de control (admin/staff)
│
├── capasBack/                           ← ⚙️ CAPA DE LÓGICA DE NEGOCIO (Node.js)
│   ├── package.json                     ← Dependencias compartidas (express, mysql2, etc.)
│   ├── setup_db_usuarios.js             ← Script de inicialización de dbUsuarios
│   ├── setup_db_productos.js            ← Script de inicialización de dbProductos
│   ├── setup_db_pedidos.js              ← Script de inicialización de dbPedidos
│   │
│   ├── ms-usuarios/                     ← 👤 MICROSERVICIO DE USUARIOS (Puerto 3001)
│   │   ├── index.js                     ← Entry point: Express server + middlewares
│   │   ├── db.js                        ← Pool de conexiones MySQL → dbUsuarios
│   │   ├── routes/
│   │   │   └── usuarioRoutes.js         ← Definición de rutas HTTP → controlador
│   │   ├── controllers/
│   │   │   └── usuarioController.js     ← Lógica: registro, login, CRUD usuarios
│   │   └── models/
│   │       └── usuarioModel.js          ← Queries SQL: findByEmail, create, delete...
│   │
│   ├── ms-productos/                    ← 🍽️ MICROSERVICIO DE PRODUCTOS (Puerto 3002)
│   │   ├── index.js                     ← Entry point: Express server + middlewares
│   │   ├── db.js                        ← Pool de conexiones MySQL → dbProductos
│   │   ├── routes/
│   │   │   └── productoRoutes.js        ← Definición de rutas HTTP → controlador
│   │   ├── controllers/
│   │   │   └── productoController.js    ← Lógica: CRUD productos, disponibilidad
│   │   └── models/
│   │       └── productoModel.js         ← Queries SQL: findAll, create, delete...
│   │
│   └── ms-pedidos/                      ← 📦 MICROSERVICIO DE PEDIDOS (Puerto 3003)
│       ├── index.js                     ← Entry point: Express server + middlewares
│       ├── db.js                        ← Pool de conexiones MySQL → dbPedidos
│       ├── routes/
│       │   └── pedidoRoutes.js          ← Definición de rutas HTTP → controlador
│       ├── controllers/
│       │   └── pedidoController.js      ← Lógica: crear pedido, actualizar estado, enriquecer
│       └── models/
│           └── pedidoModel.js           ← Queries SQL: findAll, create, createDetalle...
│
├── DOCS/                                ← 📁 Documentación auxiliar del proyecto
│   ├── GLOSARIO_Y_MAPA_PROYECTO.md
│   ├── GUIA_WINDOWS_VIRTUALBOX.md
│   ├── MANUAL_ARQUITECTONICO_SENIOR.md
│   ├── arquitectura_microrestaurante.html
│   ├── instrucciones_vm.md
│   ├── pasos_prueba_web.md
│   ├── plan_de_cambios_microrestaurante.md
│   └── replanteacion.md
│
└── .vagrant/                            ← Datos internos de Vagrant (VMs, llaves SSH)
    └── machines/
        ├── servidorUsuarios/            ← Estado de la VM1
        ├── servidorMenu/                ← Estado de la VM2
        └── servidorPedidos/             ← Estado de la VM3
```

### Descripción de Archivos Clave

| Archivo | Propósito |
|---------|-----------|
| `Vagrantfile` | Define 3 VMs con IPs privadas, port forwarding y trigger de limpieza .lck |
| `capasBack/package.json` | Dependencias NPM compartidas: express 5.2, mysql2, cors, morgan, axios |
| `capasBack/setup_db_*.js` | Scripts one-time que crean databases, tablas y datos seed |
| `ms-*/index.js` | Entry point de cada microservicio: Express app + middlewares + listen |
| `ms-*/db.js` | Pool de conexiones MySQL para cada microservicio |
| `ms-*/routes/*.js` | Definición de endpoints HTTP y mapeo a controladores |
| `ms-*/controllers/*.js` | Lógica de negocio, validaciones, orquestación |
| `ms-*/models/*.js` | Queries SQL parametrizadas contra la base de datos |
| `capasFront/login.html` | Login con redirección por rol (admin→admin.html, cliente→index.html) |
| `capasFront/index.html` | Menú del restaurante: card grid con overlay de hover, carrito localStorage |
| `capasFront/admin.html` | Panel completo: gestión de pedidos (staff), + menú/usuarios (admin) |
| `capasFront/pedidos.html` | Carrito de compras con simulación de pago (efectivo/tarjeta/transferencia) |
| `capasFront/historial.html` | Historial de pedidos del cliente con estado coloreado |

---

# 📌 8. EXPLICACIÓN DETALLADA DE CADA MICROSERVICIO

---

## 8.1 ⚙️ MS-Usuarios (Puerto 3001)

### Propósito
Gestionar todo el ciclo de vida de los usuarios del sistema: registro, autenticación (login), consulta y eliminación. Es el servicio de **identidad** del sistema.

### Problema que Resuelve
Centraliza la gestión de identidad para que los otros microservicios no necesiten manejar autenticación. Provee un endpoint de consulta por ID que el MS-Pedidos usa para validar usuarios y obtener nombres.

### Archivos que Intervienen

| Archivo | Líneas | Responsabilidad |
|---------|--------|----------------|
| [index.js](file:///Users/usuario/Desktop/proyecto-restaurante/capasBack/ms-usuarios/index.js) | 1-20 | Entry point, configuración de Express y middlewares |
| [db.js](file:///Users/usuario/Desktop/proyecto-restaurante/capasBack/ms-usuarios/db.js) | 1-22 | Pool de conexiones a dbUsuarios |
| [usuarioRoutes.js](file:///Users/usuario/Desktop/proyecto-restaurante/capasBack/ms-usuarios/routes/usuarioRoutes.js) | 1-12 | 5 rutas HTTP definidas |
| [usuarioController.js](file:///Users/usuario/Desktop/proyecto-restaurante/capasBack/ms-usuarios/controllers/usuarioController.js) | 1-73 | 5 funciones de lógica de negocio |
| [usuarioModel.js](file:///Users/usuario/Desktop/proyecto-restaurante/capasBack/ms-usuarios/models/usuarioModel.js) | 1-32 | 5 métodos de acceso a datos |

### Endpoints del Microservicio

| Método | Ruta | Controlador | Descripción |
|--------|------|------------|-------------|
| POST | `/api/usuarios/registro` | `registro` | Registrar nuevo usuario |
| POST | `/api/usuarios/login` | `login` | Autenticar usuario |
| GET | `/api/usuarios` | `listarUsuarios` | Listar todos (excepto admin) |
| GET | `/api/usuarios/:id` | `obtenerUsuario` | Obtener usuario por ID |
| DELETE | `/api/usuarios/:id` | `eliminarUsuario` | Eliminar usuario |

### Flujo Interno Detallado

**Ruta de ejemplo: POST /api/usuarios/registro**

```
Frontend (registro.html, línea 56-65)
  └─→ fetch('http://localhost:3001/api/usuarios/registro', {method:'POST', body: JSON})
        └─→ Express Router (usuarioRoutes.js, línea 6)
              router.post('/registro', usuarioController.registro)
              └─→ Controller (usuarioController.js, líneas 4-15)
                    const { nombre, email, password, telefono, rol } = req.body;
                    └─→ Model (usuarioModel.js, líneas 20-25)
                          db.query('INSERT INTO usuarios (...) VALUES (?,?,?,?,?)', [...])
                          └─→ MySQL (dbUsuarios.usuarios)
                                │
                          ←─── result (insertId) o error ER_DUP_ENTRY
                    ←─── res.json({mensaje}) o res.status(400).json({error})
              ←─── HTTP Response JSON
        ←─── data = await res.json()
  ←─── alert() + redirect
```

**Ruta de ejemplo: POST /api/usuarios/login**

El controlador de login ([usuarioController.js](file:///Users/usuario/Desktop/proyecto-restaurante/capasBack/ms-usuarios/controllers/usuarioController.js), líneas 17-39) implementa:

```javascript
// Línea 21: Busca usuario por email
const usuario = await UsuarioModel.findByEmail(email);

// Línea 23-26: Verifica existencia
if (!usuario) {
    return res.status(401).json({ error: 'Usuario no encontrado' });
}

// Línea 28-35: Comparación de contraseña en texto plano
if (usuario.password === password) {
    // Línea 30: Desestructuración para excluir password de la respuesta
    const { password: _, ...usuarioSinPass } = usuario;
    res.json({ mensaje: 'Login exitoso', usuario: usuarioSinPass });
} else {
    res.status(401).json({ error: 'Credenciales incorrectas' });
}
```

### Interacción con Otros Servicios

El MS-Usuarios es **consumido** por el MS-Pedidos:

- `pedidoController.js` línea 14: `axios.get('http://192.168.100.2:3001/api/usuarios/${pedido.id_usuario}')` — Para obtener el nombre del cliente al listar pedidos
- `pedidoController.js` línea 80: `axios.get('http://192.168.100.2:3001/api/usuarios/${id_usuario}')` — Para validar existencia del usuario al crear un pedido

---

## 8.2 ⚙️ MS-Productos (Puerto 3002)

### Propósito
Gestionar el catálogo de platos del restaurante: listar, crear, eliminar y controlar la disponibilidad de cada plato.

### Problema que Resuelve
Desacopla la gestión del menú del resto del sistema. El admin puede modificar el catálogo sin afectar pedidos existentes. Provee un endpoint de consulta por ID que el MS-Pedidos usa para obtener precios y nombres de productos.

### Archivos que Intervienen

| Archivo | Líneas | Responsabilidad |
|---------|--------|----------------|
| [index.js](file:///Users/usuario/Desktop/proyecto-restaurante/capasBack/ms-productos/index.js) | 1-20 | Entry point, Express + middlewares |
| [db.js](file:///Users/usuario/Desktop/proyecto-restaurante/capasBack/ms-productos/db.js) | 1-22 | Pool de conexiones a dbProductos |
| [productoRoutes.js](file:///Users/usuario/Desktop/proyecto-restaurante/capasBack/ms-productos/routes/productoRoutes.js) | 1-12 | 5 rutas HTTP |
| [productoController.js](file:///Users/usuario/Desktop/proyecto-restaurante/capasBack/ms-productos/controllers/productoController.js) | 1-56 | 5 funciones de negocio |
| [productoModel.js](file:///Users/usuario/Desktop/proyecto-restaurante/capasBack/ms-productos/models/productoModel.js) | 1-30 | 5 métodos de datos |

### Endpoints del Microservicio

| Método | Ruta | Controlador | Descripción |
|--------|------|------------|-------------|
| GET | `/api/productos` | `listarProductos` | Listar todos los productos |
| GET | `/api/productos/:id` | `obtenerProducto` | Obtener producto por ID |
| POST | `/api/productos` | `crearProducto` | Crear nuevo plato |
| PUT | `/api/productos/:id/disponibilidad` | `cambiarDisponibilidad` | Toggle disponible/agotado |
| DELETE | `/api/productos/:id` | `eliminarProducto` | Eliminar plato del menú |

### Flujo Interno Detallado

**Carga del menú en el frontend:**

```
index.html (línea 160-211)
  window.onload → cargarPlatos()
  └─→ fetch('http://localhost:3002/api/productos')  [GET]
        └─→ Router (productoRoutes.js, línea 6)
              router.get('/', productoController.listarProductos)
              └─→ Controller (productoController.js, líneas 4-11)
                    const productos = await ProductoModel.findAll();
                    └─→ Model (productoModel.js, líneas 4-6)
                          db.query('SELECT * FROM productos')
                          └─→ MySQL: retorna TODOS los productos
                    ←─── res.json(productos)
        ←─── Array de productos JSON
  └─→ Frontend: filtra disponible===1, genera HTML cards dinámicamente
```

**Creación de plato (admin):**

El controlador de creación ([productoController.js](file:///Users/usuario/Desktop/proyecto-restaurante/capasBack/ms-productos/controllers/productoController.js), líneas 24-32):

```javascript
crearProducto: async (req, res) => {
    const { nombre, precio, descripcion, imagen_url } = req.body;
    // Model inserta con disponible=1 por defecto
    const result = await ProductoModel.create({ nombre, precio, descripcion, imagen_url });
    res.json({ mensaje: 'Plato creado con éxito', id: result.insertId });
}
```

El modelo ([productoModel.js](file:///Users/usuario/Desktop/proyecto-restaurante/capasBack/ms-productos/models/productoModel.js), líneas 14-18):

```javascript
create: async (data) => {
    const { nombre, precio, descripcion, imagen_url } = data;
    const query = 'INSERT INTO productos (nombre, precio, descripcion, imagen_url, disponible) VALUES (?, ?, ?, ?, 1)';
    const [results] = await db.query(query, [nombre, precio, descripcion, imagen_url]);
    return results;
}
```

### Interacción con Otros Servicios

El MS-Productos es **consumido** por el MS-Pedidos:

- `pedidoController.js` línea 27: `axios.get('http://192.168.100.3:3002/api/productos/${detalle.id_producto}')` — Para enriquecer detalles de pedido con nombre del producto
- `pedidoController.js` línea 58: Ídem, para historial del usuario
- `pedidoController.js` línea 89: `axios.get('http://192.168.100.3:3002/api/productos/${item.id_producto}')` — Para validar producto y obtener precio real al crear pedido

---

## 8.3 ⚙️ MS-Pedidos (Puerto 3003)

### Propósito
Gestionar el ciclo de vida completo de los pedidos: creación, seguimiento de estados, historial del cliente y eliminación. Es el servicio **orquestador** que coordina información de los otros dos microservicios.

### Problema que Resuelve
Centraliza la lógica de pedidos y actúa como **compositor de datos** (API Composition pattern). Cuando el frontend solicita la lista de pedidos, este servicio no solo retorna los datos locales sino que los **enriquece** consultando a los otros microservicios para incluir nombres de clientes y productos.

### Archivos que Intervienen

| Archivo | Líneas | Responsabilidad |
|---------|--------|----------------|
| [index.js](file:///Users/usuario/Desktop/proyecto-restaurante/capasBack/ms-pedidos/index.js) | 1-20 | Entry point, Express + middlewares |
| [db.js](file:///Users/usuario/Desktop/proyecto-restaurante/capasBack/ms-pedidos/db.js) | 1-22 | Pool de conexiones a dbPedidos |
| [pedidoRoutes.js](file:///Users/usuario/Desktop/proyecto-restaurante/capasBack/ms-pedidos/routes/pedidoRoutes.js) | 1-12 | 5 rutas HTTP |
| [pedidoController.js](file:///Users/usuario/Desktop/proyecto-restaurante/capasBack/ms-pedidos/controllers/pedidoController.js) | 1-127 | 5 funciones (incluye lógica de orquestación) |
| [pedidoModel.js](file:///Users/usuario/Desktop/proyecto-restaurante/capasBack/ms-pedidos/models/pedidoModel.js) | 1-45 | 7 métodos de datos |

### Endpoints del Microservicio

| Método | Ruta | Controlador | Descripción |
|--------|------|------------|-------------|
| GET | `/api/pedidos` | `listarPedidos` | Listar todos (enriquecidos) |
| GET | `/api/pedidos/usuario/:id_usuario` | `historialUsuario` | Historial del cliente |
| POST | `/api/pedidos` | `crearPedido` | Crear pedido completo |
| PUT | `/api/pedidos/:id` | `actualizarEstado` | Cambiar estado del pedido |
| DELETE | `/api/pedidos/:id` | `eliminarPedido` | Eliminar pedido y detalles |

### Flujo Interno Detallado — Crear Pedido (el más complejo)

Este es el flujo más importante del sistema. El controlador `crearPedido` ([pedidoController.js](file:///Users/usuario/Desktop/proyecto-restaurante/capasBack/ms-pedidos/controllers/pedidoController.js), líneas 76-101) orquesta tres operaciones distribuidas:

```javascript
crearPedido: async (req, res) => {
    const { id_usuario, total, productos } = req.body;
    try {
        // PASO 1: Validar usuario via REST → MS-Usuarios (línea 80)
        await axios.get(`http://192.168.100.2:3001/api/usuarios/${id_usuario}`);

        // PASO 2: Insertar cabecera del pedido en MySQL local (línea 83)
        const id_pedido = await PedidoModel.create(id_usuario, total);

        // PASO 3: Por cada producto del carrito (líneas 86-93)
        if (productos && productos.length > 0) {
            for (const item of productos) {
                // 3a. Validar producto y traer precio via REST → MS-Productos
                const { data: producto } = await axios.get(
                    `http://192.168.100.3:3002/api/productos/${item.id_producto}`
                );
                // 3b. Insertar detalle en MySQL local
                await PedidoModel.createDetalle(
                    id_pedido, item.id_producto, item.cantidad, producto.precio
                );
            }
        }

        res.status(201).json({ mensaje: 'Pedido creado exitosamente', id_pedido });
    } catch (err) {
        if(err.response && err.response.status === 404) {
            return res.status(404).json({ 
                error: 'Usuario o producto no existe (validación REST fallida)' 
            });
        }
        res.status(500).json({ error: err.message });
    }
}
```

### Flujo Interno Detallado — Listar Pedidos Enriquecidos

El método `listarPedidos` ([pedidoController.js](file:///Users/usuario/Desktop/proyecto-restaurante/capasBack/ms-pedidos/controllers/pedidoController.js), líneas 5-43) implementa el patrón **API Composition**:

```javascript
listarPedidos: async (req, res) => {
    const pedidos = await PedidoModel.findAll();  // Datos locales

    const pedidosEnriquecidos = await Promise.all(
        pedidos.map(async (pedido) => {
            // 1. Enriquecer con nombre del cliente → MS-Usuarios
            let nombre_cliente = 'No encontrado';
            try {
                const { data: usuario } = await axios.get(
                    `http://192.168.100.2:3001/api/usuarios/${pedido.id_usuario}`
                );
                nombre_cliente = usuario.nombre;
            } catch (err) { }  // Falla silenciosa si el usuario fue eliminado
            pedido.cliente = nombre_cliente;

            // 2. Obtener detalles del pedido (tabla local)
            const detalles = await PedidoModel.findDetallesByPedido(pedido.id);
            
            // 3. Enriquecer cada detalle con nombre del producto → MS-Productos
            const detallesEnriquecidos = await Promise.all(
                detalles.map(async (detalle) => {
                    let nombre_producto = 'Desconocido';
                    try {
                        const { data: producto } = await axios.get(
                            `http://192.168.100.3:3002/api/productos/${detalle.id_producto}`
                        );
                        nombre_producto = producto.nombre;
                    } catch (err) {}  // Falla silenciosa
                    return { ...detalle, nombre_producto };
                })
            );
            
            pedido.detalles = detallesEnriquecidos;
            return pedido;
        })
    );

    res.json(pedidosEnriquecidos);
}
```

### Modelo de Datos — Detalle del Model

El [pedidoModel.js](file:///Users/usuario/Desktop/proyecto-restaurante/capasBack/ms-pedidos/models/pedidoModel.js) tiene 7 métodos — es el model más complejo del sistema:

| Método | Líneas | SQL | Propósito |
|--------|--------|-----|----------|
| `findAll()` | 4-6 | `SELECT * FROM pedidos ORDER BY fecha DESC` | Todos los pedidos, más recientes primero |
| `findByUsuario(id)` | 9-11 | `SELECT * FROM pedidos WHERE id_usuario = ? ORDER BY fecha DESC` | Pedidos de un usuario específico |
| `findDetallesByPedido(id)` | 14-16 | `SELECT * FROM pedido_detalles WHERE id_pedido = ?` | Líneas de detalle de un pedido |
| `create(id_usuario, total)` | 19-24 | `INSERT INTO pedidos (id_usuario, total, estado) VALUES (?,?,?)` | Crear cabecera, retorna insertId |
| `createDetalle(...)` | 27-31 | `INSERT INTO pedido_detalles (...) VALUES (?,?,?,?)` | Insertar línea de detalle |
| `updateEstado(id, estado)` | 34-35 | `UPDATE pedidos SET estado = ? WHERE id = ?` | Cambiar estado del pedido |
| `delete(id)` | 38-42 | `DELETE FROM pedido_detalles WHERE id_pedido = ?` + `DELETE FROM pedidos WHERE id = ?` | Elimina detalles primero, luego cabecera |

---

# 📌 9. ENDPOINTS DETALLADOS

---

## 9.1 📡 MS-Usuarios (Puerto 3001)

---

### REGISTRO DE USUARIO

**Método:** `POST`  
**Ruta:** `/api/usuarios/registro`  
**Archivo:** [usuarioRoutes.js](file:///Users/usuario/Desktop/proyecto-restaurante/capasBack/ms-usuarios/routes/usuarioRoutes.js) línea 6 → [usuarioController.js](file:///Users/usuario/Desktop/proyecto-restaurante/capasBack/ms-usuarios/controllers/usuarioController.js) líneas 4-15

**Body (JSON):**
```json
{
    "nombre": "Juan Pérez",
    "email": "juan@correo.com",
    "password": "mipass123",
    "telefono": "555-1234",
    "rol": "cliente"
}
```

**Descripción:**  
Registra un nuevo usuario en la base de datos `dbUsuarios`. El campo `rol` es opcional y por defecto se establece como `'Cliente'` (línea 23 de `usuarioModel.js`: `rol || 'Cliente'`). El campo `email` tiene restricción `UNIQUE` en la tabla, por lo que si se intenta registrar un email existente, MySQL lanza el error `ER_DUP_ENTRY` que el controlador captura específicamente (línea 10) para retornar un mensaje amigable.

**Respuestas:**
- `200`: `{ mensaje: 'Usuario registrado con éxito en MS-USUARIOS' }`
- `400`: `{ error: 'El correo electrónico ya está registrado' }` (email duplicado)
- `500`: `{ error: 'mensaje del error' }` (error inesperado)

**Flujo:**  
`registro.html (línea 56)` → `usuarioRoutes.js (línea 6)` → `usuarioController.registro (línea 4)` → `UsuarioModel.create (línea 20)` → `MySQL INSERT INTO usuarios`

---

### LOGIN DE USUARIO

**Método:** `POST`  
**Ruta:** `/api/usuarios/login`  
**Archivo:** [usuarioRoutes.js](file:///Users/usuario/Desktop/proyecto-restaurante/capasBack/ms-usuarios/routes/usuarioRoutes.js) línea 7 → [usuarioController.js](file:///Users/usuario/Desktop/proyecto-restaurante/capasBack/ms-usuarios/controllers/usuarioController.js) líneas 17-39

**Body (JSON):**
```json
{
    "email": "juan@correo.com",
    "password": "mipass123"
}
```

**Descripción:**  
Autentica un usuario verificando email y contraseña contra la base de datos. Primero busca el usuario por email usando `UsuarioModel.findByEmail()`. Si no existe, retorna 401. Si existe, compara la contraseña en texto plano. Al ser exitoso, retorna el objeto usuario completo **sin el campo password** — esto se logra con desestructuración de JavaScript: `const { password: _, ...usuarioSinPass } = usuario` (línea 30). El frontend guarda este objeto en `localStorage` para mantener la sesión.

**Respuestas:**
- `200`: `{ mensaje: 'Login exitoso', usuario: { id, nombre, email, rol, telefono } }`
- `401`: `{ error: 'Usuario no encontrado' }` o `{ error: 'Credenciales incorrectas' }`
- `500`: `{ error: 'mensaje del error' }`

**Flujo:**  
`login.html (línea 59)` → `usuarioRoutes.js (línea 7)` → `usuarioController.login (línea 17)` → `UsuarioModel.findByEmail (línea 4)` → `MySQL SELECT * FROM usuarios WHERE email = ?`

---

### LISTAR USUARIOS

**Método:** `GET`  
**Ruta:** `/api/usuarios`  
**Archivo:** [usuarioRoutes.js](file:///Users/usuario/Desktop/proyecto-restaurante/capasBack/ms-usuarios/routes/usuarioRoutes.js) línea 8 → [usuarioController.js](file:///Users/usuario/Desktop/proyecto-restaurante/capasBack/ms-usuarios/controllers/usuarioController.js) líneas 42-49

**Descripción:**  
Retorna la lista de todos los usuarios del sistema, **excluyendo a los administradores** (la query filtra `WHERE rol != "admin"`, línea 16 de `usuarioModel.js`). Se retornan únicamente los campos: `id`, `nombre`, `email`, `rol`, `telefono` — el campo `password` no se incluye en el SELECT. Este endpoint es usado por el panel de administración para mostrar la tabla de usuarios.

**Respuestas:**
- `200`: Array de objetos usuario `[{ id, nombre, email, rol, telefono }, ...]`
- `500`: `{ error: 'mensaje del error' }`

**Flujo:**  
`admin.html (línea 227)` → `usuarioRoutes.js (línea 8)` → `usuarioController.listarUsuarios (línea 42)` → `UsuarioModel.findAll (línea 14)` → `MySQL SELECT id, nombre, email, rol, telefono FROM usuarios WHERE rol != "admin"`

---

### OBTENER USUARIO POR ID

**Método:** `GET`  
**Ruta:** `/api/usuarios/:id`  
**Archivo:** [usuarioRoutes.js](file:///Users/usuario/Desktop/proyecto-restaurante/capasBack/ms-usuarios/routes/usuarioRoutes.js) línea 9 → [usuarioController.js](file:///Users/usuario/Desktop/proyecto-restaurante/capasBack/ms-usuarios/controllers/usuarioController.js) líneas 51-59

**Parámetro URL:** `id` — ID numérico del usuario

**Descripción:**  
Consulta un usuario específico por su identificador. Si no se encuentra, retorna 404. Este endpoint es **fundamental para la comunicación inter-servicios**: el MS-Pedidos lo llama mediante Axios para (1) validar que un usuario existe antes de crear un pedido, y (2) obtener el nombre del cliente para enriquecer la visualización de pedidos.

**Respuestas:**
- `200`: `{ id, nombre, email, password, telefono, rol }` (objeto usuario completo)
- `404`: `{ error: 'Usuario no encontrado' }`
- `500`: `{ error: 'mensaje del error' }`

**Flujo (inter-servicio):**  
`pedidoController.js (línea 14 o 80)` → Axios GET → `usuarioRoutes.js (línea 9)` → `usuarioController.obtenerUsuario (línea 51)` → `UsuarioModel.findById (línea 9)` → `MySQL SELECT * FROM usuarios WHERE id = ?`

---

### ELIMINAR USUARIO

**Método:** `DELETE`  
**Ruta:** `/api/usuarios/:id`  
**Archivo:** [usuarioRoutes.js](file:///Users/usuario/Desktop/proyecto-restaurante/capasBack/ms-usuarios/routes/usuarioRoutes.js) línea 10 → [usuarioController.js](file:///Users/usuario/Desktop/proyecto-restaurante/capasBack/ms-usuarios/controllers/usuarioController.js) líneas 62-70

**Parámetro URL:** `id` — ID numérico del usuario a eliminar

**Descripción:**  
Elimina permanentemente un usuario de la base de datos. No verifica si el usuario tiene pedidos asociados (no hay foreign keys entre servicios). El frontend solicita confirmación mediante `confirm()` antes de enviar la petición (línea 238 de `admin.html`).

**Respuestas:**
- `200`: `{ mensaje: 'Usuario eliminado correctamente' }`
- `500`: `{ error: 'mensaje del error' }`

**Flujo:**  
`admin.html (línea 239)` → `fetch DELETE` → `usuarioRoutes.js (línea 10)` → `usuarioController.eliminarUsuario (línea 62)` → `UsuarioModel.delete (línea 27)` → `MySQL DELETE FROM usuarios WHERE id = ?`

---

## 9.2 📡 MS-Productos (Puerto 3002)

---

### LISTAR PRODUCTOS

**Método:** `GET`  
**Ruta:** `/api/productos`  
**Archivo:** [productoRoutes.js](file:///Users/usuario/Desktop/proyecto-restaurante/capasBack/ms-productos/routes/productoRoutes.js) línea 6 → [productoController.js](file:///Users/usuario/Desktop/proyecto-restaurante/capasBack/ms-productos/controllers/productoController.js) líneas 4-11

**Descripción:**  
Retorna la lista completa de todos los productos almacenados en la base de datos, incluyendo los no disponibles. El backend retorna **todos** los productos; el filtrado de disponibilidad se realiza en el **frontend** (`index.html`, línea 168: `todosLosPlatos.filter(p => p.disponible === 1)`). Esto permite que el panel de admin vea también los platos marcados como agotados.

**Respuestas:**
- `200`: `[{ id, nombre, precio, descripcion, imagen_url, disponible }, ...]`
- `500`: `{ error: 'mensaje del error' }`

**Flujo:**  
`index.html (línea 163)` o `admin.html (línea 180)` → `productoRoutes.js (línea 6)` → `productoController.listarProductos (línea 4)` → `ProductoModel.findAll (línea 4)` → `MySQL SELECT * FROM productos`

---

### OBTENER PRODUCTO POR ID

**Método:** `GET`  
**Ruta:** `/api/productos/:id`  
**Archivo:** [productoRoutes.js](file:///Users/usuario/Desktop/proyecto-restaurante/capasBack/ms-productos/routes/productoRoutes.js) línea 7 → [productoController.js](file:///Users/usuario/Desktop/proyecto-restaurante/capasBack/ms-productos/controllers/productoController.js) líneas 13-22

**Parámetro URL:** `id` — ID numérico del producto

**Descripción:**  
Consulta un producto específico por su ID. Retorna 404 si no existe. Este endpoint es la **interfaz de servicio** que el MS-Pedidos consume para: (1) enriquecer los detalles de pedidos con el nombre del producto, y (2) obtener el precio real del producto al momento de crear un pedido (asegurando que el precio registrado sea el del servidor, no el del frontend).

**Respuestas:**
- `200`: `{ id, nombre, precio, descripcion, imagen_url, disponible }`
- `404`: `{ error: 'Producto no encontrado' }`
- `500`: `{ error: 'mensaje del error' }`

**Flujo (inter-servicio):**  
`pedidoController.js (línea 27, 58 o 89)` → Axios GET → `productoRoutes.js (línea 7)` → `productoController.obtenerProducto (línea 13)` → `ProductoModel.findById (línea 9)` → `MySQL SELECT * FROM productos WHERE id = ?`

---

### CREAR PRODUCTO

**Método:** `POST`  
**Ruta:** `/api/productos`  
**Archivo:** [productoRoutes.js](file:///Users/usuario/Desktop/proyecto-restaurante/capasBack/ms-productos/routes/productoRoutes.js) línea 8 → [productoController.js](file:///Users/usuario/Desktop/proyecto-restaurante/capasBack/ms-productos/controllers/productoController.js) líneas 24-32

**Body (JSON):**
```json
{
    "nombre": "Tacos al Pastor",
    "precio": 85.50,
    "descripcion": "Tacos de cerdo adobado con piña",
    "imagen_url": "https://ejemplo.com/tacos.jpg"
}
```

**Descripción:**  
Crea un nuevo plato en el menú del restaurante. El campo `disponible` se establece automáticamente en `1` (activo) en la query INSERT del modelo (línea 16 de `productoModel.js`). El `insertId` generado se retorna al frontend pero no se usa actualmente.

**Respuestas:**
- `200`: `{ mensaje: 'Plato creado con éxito en MS-PRODUCTOS', id: insertId }`
- `500`: `{ error: 'mensaje del error' }`

**Flujo:**  
`admin.html (línea 210)` → `fetch POST` → `productoRoutes.js (línea 8)` → `productoController.crearProducto (línea 24)` → `ProductoModel.create (línea 14)` → `MySQL INSERT INTO productos`

---

### CAMBIAR DISPONIBILIDAD

**Método:** `PUT`  
**Ruta:** `/api/productos/:id/disponibilidad`  
**Archivo:** [productoRoutes.js](file:///Users/usuario/Desktop/proyecto-restaurante/capasBack/ms-productos/routes/productoRoutes.js) línea 9 → [productoController.js](file:///Users/usuario/Desktop/proyecto-restaurante/capasBack/ms-productos/controllers/productoController.js) líneas 34-43

**Parámetro URL:** `id` — ID del producto  
**Body (JSON):**
```json
{ "disponible": 0 }
```

**Descripción:**  
Alterna la disponibilidad de un plato. El valor `1` significa disponible (se muestra en el menú del cliente), y `0` significa agotado (no se muestra). El frontend del admin usa un botón toggle que envía el valor inverso al actual (`admin.html`, línea 186: `cambiarDisponibilidad(${p.id}, ${p.disponible ? 0 : 1})`).

**Respuestas:**
- `200`: `{ mensaje: 'Disponibilidad actualizada desde MS-PRODUCTOS' }`
- `500`: `{ error: 'mensaje del error' }`

**Flujo:**  
`admin.html (línea 196)` → `fetch PUT` → `productoRoutes.js (línea 9)` → `productoController.cambiarDisponibilidad (línea 34)` → `ProductoModel.updateDisponibilidad (línea 21)` → `MySQL UPDATE productos SET disponible = ? WHERE id = ?`

---

### ELIMINAR PRODUCTO

**Método:** `DELETE`  
**Ruta:** `/api/productos/:id`  
**Archivo:** [productoRoutes.js](file:///Users/usuario/Desktop/proyecto-restaurante/capasBack/ms-productos/routes/productoRoutes.js) línea 10 → [productoController.js](file:///Users/usuario/Desktop/proyecto-restaurante/capasBack/ms-productos/controllers/productoController.js) líneas 45-53

**Parámetro URL:** `id` — ID del producto a eliminar

**Descripción:**  
Elimina permanentemente un plato del menú. Los detalles de pedidos históricos que referencien este producto por `id_producto` quedarán con un producto inexistente, lo que causa que el enriquecimiento muestre "Desconocido" como nombre del producto (manejo de error silencioso en `pedidoController.js`).

**Respuestas:**
- `200`: `{ mensaje: 'Plato eliminado correctamente' }`
- `500`: `{ error: 'mensaje del error' }`

**Flujo:**  
`admin.html (línea 220)` → `confirm() + fetch DELETE` → `productoRoutes.js (línea 10)` → `productoController.eliminarProducto (línea 45)` → `ProductoModel.delete (línea 25)` → `MySQL DELETE FROM productos WHERE id = ?`

---

## 9.3 📡 MS-Pedidos (Puerto 3003)

---

### LISTAR TODOS LOS PEDIDOS (ENRIQUECIDOS)

**Método:** `GET`  
**Ruta:** `/api/pedidos`  
**Archivo:** [pedidoRoutes.js](file:///Users/usuario/Desktop/proyecto-restaurante/capasBack/ms-pedidos/routes/pedidoRoutes.js) línea 6 → [pedidoController.js](file:///Users/usuario/Desktop/proyecto-restaurante/capasBack/ms-pedidos/controllers/pedidoController.js) líneas 5-43

**Descripción:**  
Retorna todos los pedidos del sistema ordenados por fecha descendente, **enriquecidos** con datos de otros microservicios. Para cada pedido: (1) consulta MS-Usuarios para obtener el nombre del cliente, (2) obtiene los detalles del pedido de la tabla local `pedido_detalles`, y (3) para cada detalle, consulta MS-Productos para obtener el nombre del producto. Se usa `Promise.all()` para paralelizar las consultas por pedido. Los errores en las consultas inter-servicio se manejan silenciosamente (catch vacío), mostrando "No encontrado" o "Desconocido".

**Respuestas:**
- `200`: Array enriquecido:
```json
[{
    "id": 1,
    "id_usuario": 5,
    "total": 170.00,
    "estado": "Pendiente",
    "fecha": "2026-04-10T...",
    "cliente": "Juan Pérez",
    "detalles": [
        { "id": 1, "id_pedido": 1, "id_producto": 3, "cantidad": 2, "precio_unitario": 85.00, "nombre_producto": "Tacos al Pastor" }
    ]
}]
```
- `500`: `{ error: 'mensaje del error' }`

**Flujo:**  
`admin.html (línea 128)` → `fetch GET` → `pedidoRoutes.js (línea 6)` → `pedidoController.listarPedidos (línea 5)` → `PedidoModel.findAll (línea 4)` → MySQL + Axios → MS-Usuarios + MS-Productos → Respuesta enriquecida

---

### HISTORIAL DE PEDIDOS POR USUARIO

**Método:** `GET`  
**Ruta:** `/api/pedidos/usuario/:id_usuario`  
**Archivo:** [pedidoRoutes.js](file:///Users/usuario/Desktop/proyecto-restaurante/capasBack/ms-pedidos/routes/pedidoRoutes.js) línea 7 → [pedidoController.js](file:///Users/usuario/Desktop/proyecto-restaurante/capasBack/ms-pedidos/controllers/pedidoController.js) líneas 45-74

**Parámetro URL:** `id_usuario` — ID del usuario cuyos pedidos se consultan

**Descripción:**  
Retorna los pedidos de un usuario específico, enriquecidos con nombres de productos (consulta MS-Productos por cada detalle). A diferencia de `listarPedidos`, no necesita consultar MS-Usuarios porque es el propio usuario quien consulta su historial. Los pedidos se ordenan por fecha descendente (más recientes primero).

**Respuestas:**
- `200`: Array enriquecido similar al endpoint anterior, filtrado por usuario
- `500`: `{ error: 'mensaje del error' }`

**Flujo:**  
`historial.html (línea 75)` → `fetch GET /api/pedidos/usuario/${usuario.id}` → `pedidoRoutes.js (línea 7)` → `pedidoController.historialUsuario (línea 45)` → `PedidoModel.findByUsuario (línea 9)` → MySQL + Axios → MS-Productos → Respuesta enriquecida

---

### CREAR PEDIDO

**Método:** `POST`  
**Ruta:** `/api/pedidos`  
**Archivo:** [pedidoRoutes.js](file:///Users/usuario/Desktop/proyecto-restaurante/capasBack/ms-pedidos/routes/pedidoRoutes.js) línea 8 → [pedidoController.js](file:///Users/usuario/Desktop/proyecto-restaurante/capasBack/ms-pedidos/controllers/pedidoController.js) líneas 76-101

**Body (JSON):**
```json
{
    "id_usuario": 5,
    "total": 170.00,
    "productos": [
        { "id_producto": 3, "cantidad": 2 },
        { "id_producto": 7, "cantidad": 1 }
    ]
}
```

**Descripción:**  
Crea un nuevo pedido ejecutando una transacción lógica distribuida en 3 pasos: (1) **Validación de usuario** — llama al MS-Usuarios por Axios para verificar que el `id_usuario` existe (si no existe, Axios lanza error 404 que se captura). (2) **Inserción de cabecera** — inserta en la tabla `pedidos` con estado `'Pendiente'` y retorna el `insertId`. (3) **Inserción de detalles** — por cada producto del carrito, llama al MS-Productos por Axios para obtener el **precio real** del producto (no confía en el precio del frontend), luego inserta el detalle en `pedido_detalles` con el `precio_unitario` del servidor.

**Respuestas:**
- `201`: `{ mensaje: 'Pedido creado exitosamente', id_pedido: insertId }`
- `404`: `{ error: 'Usuario o producto no existe (validación REST fallida)' }`
- `500`: `{ error: 'mensaje del error' }`

**Flujo:**  
`pedidos.html (línea 118)` → `fetch POST` → `pedidoRoutes.js (línea 8)` → `pedidoController.crearPedido (línea 76)` → Axios GET a MS-Usuarios (validar) → `PedidoModel.create (línea 19)` → MySQL INSERT cabecera → [loop] Axios GET a MS-Productos (precio) → `PedidoModel.createDetalle (línea 27)` → MySQL INSERT detalle

---

### ACTUALIZAR ESTADO DE PEDIDO

**Método:** `PUT`  
**Ruta:** `/api/pedidos/:id`  
**Archivo:** [pedidoRoutes.js](file:///Users/usuario/Desktop/proyecto-restaurante/capasBack/ms-pedidos/routes/pedidoRoutes.js) línea 9 → [pedidoController.js](file:///Users/usuario/Desktop/proyecto-restaurante/capasBack/ms-pedidos/controllers/pedidoController.js) líneas 104-113

**Parámetro URL:** `id` — ID del pedido  
**Body (JSON):**
```json
{ "estado": "En preparación" }
```

**Descripción:**  
Actualiza el estado de un pedido. Los estados válidos son definidos por el ENUM de MySQL: `'Pendiente'`, `'En preparación'`, `'Listo'`, `'Entregado'`, `'Cancelado'`. El frontend del admin presenta un `<select>` con las opciones disponibles y dispara la actualización al cambiar la selección (`onchange`).

**Respuestas:**
- `200`: `{ mensaje: 'Estado actualizado correctamente' }`
- `500`: `{ error: 'mensaje del error' }`

**Flujo:**  
`admin.html (línea 164)` → `fetch PUT` → `pedidoRoutes.js (línea 9)` → `pedidoController.actualizarEstado (línea 104)` → `PedidoModel.updateEstado (línea 34)` → `MySQL UPDATE pedidos SET estado = ? WHERE id = ?`

---

### ELIMINAR PEDIDO

**Método:** `DELETE`  
**Ruta:** `/api/pedidos/:id`  
**Archivo:** [pedidoRoutes.js](file:///Users/usuario/Desktop/proyecto-restaurante/capasBack/ms-pedidos/routes/pedidoRoutes.js) línea 10 → [pedidoController.js](file:///Users/usuario/Desktop/proyecto-restaurante/capasBack/ms-pedidos/controllers/pedidoController.js) líneas 115-123

**Parámetro URL:** `id` — ID del pedido a eliminar

**Descripción:**  
Elimina un pedido y todos sus registros de detalle asociados. El modelo implementa la eliminación en el **orden correcto de integridad**: primero elimina los registros de `pedido_detalles` que referencian al pedido (línea 40: `DELETE FROM pedido_detalles WHERE id_pedido = ?`), y luego elimina la cabecera del pedido (línea 41: `DELETE FROM pedidos WHERE id = ?`). Esto evita registros huérfanos.

**Respuestas:**
- `200`: `{ mensaje: 'Pedido eliminado correctamente' }`
- `500`: `{ error: 'mensaje del error' }`

**Flujo:**  
`admin.html (línea 173)` → `confirm() + fetch DELETE` → `pedidoRoutes.js (línea 10)` → `pedidoController.eliminarPedido (línea 115)` → `PedidoModel.delete (línea 38)` → MySQL DELETE detalles → MySQL DELETE cabecera

---

# 📌 10. CONCLUSIONES TÉCNICAS

## 10.1 Ventajas de la Arquitectura

| Ventaja | Descripción |
|---------|-------------|
| **Separación de responsabilidades** | Cada microservicio gestiona un único dominio funcional (Single Responsibility Principle aplicado a nivel de servicio) |
| **Despliegue independiente** | Cada servicio puede actualizarse, reiniciarse o escalarse sin afectar a los demás |
| **Aislamiento de datos** | Patrón Database-per-Service: cada servicio tiene su propia base de datos, eliminando acoplamiento a nivel de datos |
| **Tecnología homogénea bien implementada** | Stack consistente (Node.js + Express + MySQL) que facilita el mantenimiento y la curva de aprendizaje |
| **Patrón MVC claro** | Cada microservicio implementa el patrón Model-View-Controller de forma consistente y predecible |
| **Simulación de infraestructura real** | El uso de Vagrant + VMware simula un entorno de producción distribuido, proporcionando experiencia valiosa en operaciones |
| **Comunicación inter-servicio documentada** | Las URLs de Axios usan IPs estáticas de la red privada, haciendo explícita la topología de red |
| **Enriquecimiento de datos (API Composition)** | El MS-Pedidos demuestra un patrón real de orquestación de datos distribuidos |

## 10.2 Desventajas y Limitaciones

| Desventaja | Impacto | Detalle Técnico |
|------------|---------|----------------|
| **Contraseñas en texto plano** | Crítico | El login compara `usuario.password === password` sin hashing. En producción se debe usar bcrypt o argon2. |
| **Sin autenticación de endpoints** | Crítico | No hay JWT, tokens ni middleware de autenticación. Cualquier persona puede llamar a los endpoints de eliminación o administración. |
| **URLs de servicio hardcodeadas** | Medio | Las IPs `192.168.100.x` están hardcodeadas en el código del controlador de pedidos. Si una IP cambia, hay que modificar el código fuente. |
| **Comunicación síncrona y acoplamiento temporal** | Medio | Si MS-Usuarios o MS-Productos están caídos, MS-Pedidos no puede crear pedidos. No hay circuit breaker ni fallback. |
| **Sin validación robusta de entrada** | Medio | No se validan tipos de datos, longitudes ni formatos más allá de las restricciones SQL básicas. |
| **Credenciales de BD en código** | Medio | `password: '0611'` está hardcodeada en cada `db.js`. Debería usar variables de entorno. |
| **Sin transacciones ACID distribuidas** | Medio | La creación de pedido no es atómica: si falla a mitad, puede quedar una cabecera sin detalles. |
| **Frontend sin framework** | Bajo | JavaScript vanilla es funcional pero dificulta la mantenibilidad a escala. Adecuado para el alcance actual. |

## 10.3 Posibles Mejoras

### Seguridad (Prioridad Alta)
1. **Implementar bcrypt** para hash de contraseñas: `const hash = await bcrypt.hash(password, 10)`
2. **Agregar JWT** (JSON Web Tokens) para autenticación stateless entre frontend y backend
3. **Middleware de autorización** que verifique rol antes de permitir acceso a endpoints protegidos
4. **Variables de entorno** (`.env` + `dotenv`) para credenciales de base de datos

### Resiliencia (Prioridad Media)
5. **Circuit breaker** con librería como `opossum` para manejar caídas de servicios dependientes
6. **Timeout y retry** en las llamadas Axios inter-servicio
7. **Cache de datos** con Redis para reducir llamadas repetidas al MS-Usuarios y MS-Productos
8. **Health checks** en cada microservicio (`GET /health`)

### Infraestructura (Prioridad Media)
9. **Service discovery** con Consul o etcd en lugar de IPs hardcodeadas
10. **API Gateway** (nginx reverse proxy o Express Gateway) como punto de entrada único
11. **Docker + Docker Compose** como alternativa más liviana a las VMs completas de Vagrant
12. **CI/CD pipeline** para despliegue automatizado

### Funcionalidad (Prioridad Baja)
13. **Websockets** para actualización en tiempo real del estado de pedidos en el panel del staff
14. **Paginación** en los endpoints de listado para manejar grandes volúmenes
15. **Búsqueda y filtros** en el menú de productos
16. **Notificaciones** push al cliente cuando su pedido cambia de estado

## 10.4 Escalabilidad

| Aspecto | Estado Actual | Para Escalar |
|---------|--------------|-------------|
| **Horizontal** | 1 instancia por servicio en 1 VM | Balanceo de carga (Nginx/HAProxy) con múltiples instancias de cada MS |
| **Base de datos** | MySQL single-node local | Réplicas de lectura, o migración a Aurora/PlanetScale |
| **Frontend** | HTML estático en Apache | CDN (CloudFront/Cloudflare) para distribución global |
| **Comunicación** | REST síncrono | Colas de mensajes (RabbitMQ/SQS) para operaciones asíncronas |
| **Monitoreo** | `morgan('dev')` en consola | Stack de observabilidad: Prometheus + Grafana + ELK |

---

> **Documento generado mediante análisis exhaustivo del código fuente del proyecto `proyecto-restaurante`.** Todas las referencias a archivos, líneas de código, queries SQL y flujos de datos han sido verificados contra el código real del repositorio.
