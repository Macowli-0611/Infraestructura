# DOCUMENTO TÉCNICO MAESTRO — ENTREGA FINAL
## Sistema MicroRestaurante: Adaptación a Kubernetes + Spark

> **Versión:** 2.0 — Entrega Final  
> **Proyecto:** MicroRestaurante — Sistema de Gestión de Restaurante  
> **Asignatura:** Redes e Infraestructura  
> **Universidad:** Autónoma de Occidente  
> **Docente Entrega Final:** Heberth Martinez  
> **Estudiantes:** Sebastián Manrique Mejía · David Hernández Paz · Michael Macowli Cardona  
> **Propósito de este documento:** Guiar a una IA implementadora para adaptar el sistema existente a los nuevos requerimientos de la entrega final, sin romper la lógica existente.

---

## REGLA FUNDAMENTAL PARA LA IA IMPLEMENTADORA

**El proyecto YA EXISTE y YA FUNCIONA.** Tu trabajo es EXCLUSIVAMENTE:
1. Contenedorizarlo con Docker
2. Desplegarlo en Kubernetes
3. Añadir monitoreo con Prometheus + Grafana
4. Crear un dataset y una métrica con Apache Spark
5. Adaptar las URLs hardcodeadas de IPs de Vagrant a nombres de servicio de Kubernetes

**NO debes:**
- Reescribir la lógica de negocio
- Cambiar los endpoints de la API
- Modificar el esquema de base de datos
- Alterar el frontend HTML
- Agregar funcionalidades nuevas
- Cambiar las tecnologías del stack (Node.js, Express, MySQL, HTML/JS)

---

## 1. RESUMEN EJECUTIVO

### 1.1 Estado Actual del Sistema

MicroRestaurante es una aplicación de gestión de restaurante construida sobre **arquitectura de microservicios** con las siguientes características ya implementadas y funcionales:

- **3 microservicios** independientes en Node.js + Express 5.2:
  - `ms-usuarios` (puerto 3001) — autenticación y gestión de usuarios
  - `ms-productos` (puerto 3002) — catálogo de menú
  - `ms-pedidos` (puerto 3003) — gestión de pedidos y estados
- **Frontend** HTML/JS/Bootstrap 5.3 estático servido por Apache2
- **3 bases de datos MySQL** independientes (Database-per-Service): `dbUsuarios`, `dbProductos`, `dbPedidos`
- **Infraestructura actual:** 3 máquinas virtuales Vagrant con VMware Desktop (IPs: 192.168.100.2, .3, .4)
- **Comunicación inter-servicios:** REST síncrona con Axios (MS-Pedidos consume MS-Usuarios y MS-Productos)
- **DNS local:** BIND9 configurado en servidorUsuarios con dominio `microrestaurante.com`
- **Proxy inverso:** Apache2 en servidorMenu redirige `/api/*` a los microservicios

### 1.2 Objetivo de la Adecuación

La entrega final exige demostrar capacidad de **operar la misma aplicación** sobre una infraestructura moderna de orquestación de contenedores. Los cambios son exclusivamente de **infraestructura y observabilidad**, no de lógica de negocio:

| Capa | Estado Actual | Estado Objetivo |
|------|--------------|----------------|
| Infraestructura | Vagrant + VMware (3 VMs) | Docker + Kubernetes |
| Red inter-servicios | IPs estáticas Vagrant (192.168.100.x) | DNS interno de K8s (nombre-servicio.namespace.svc.cluster.local) |
| Configuración | Hardcodeada en código fuente | ConfigMaps + Secrets de K8s |
| Monitoreo | `morgan('dev')` en consola | Prometheus + Grafana |
| Análisis de datos | Ninguno | Apache Spark (dataset + métrica) |

---

## 2. ANÁLISIS DEL PROYECTO ACTUAL

### 2.1 Arquitectura Actual

```
┌─────────────────────────────────────────────────────────────┐
│                  NAVEGADOR DEL CLIENTE                      │
│         login.html, index.html, pedidos.html, admin.html    │
└──────┬───────────────────┬──────────────────┬──────────────┘
       │ fetch :3001        │ fetch :3002       │ fetch :3003
       ▼                   ▼                   ▼
┌──────────────┐  ┌────────────────┐  ┌──────────────────┐
│ VM1:192.168. │  │ VM2:192.168.   │  │ VM3:192.168.     │
│ 100.2        │  │ 100.3          │  │ 100.4            │
│ MS-Usuarios  │  │ Apache2+       │  │ MS-Pedidos       │
│ Express:3001 │  │ MS-Productos   │  │ Express:3003     │
│ MySQL:dbUsr  │  │ Express:3002   │  │ MySQL:dbPedidos  │
│              │  │ MySQL:dbProd   │  │                  │
└──────▲───────┘  └───────▲────────┘  └──────┬─────┬────┘
       │                  │                   │     │
       │  axios GET        │  axios GET         │     │
       │  /api/usuarios/:id│  /api/productos/:id│     │
       └───────────────────┴────────────────────┘     │
                  Comunicación inter-microservicios ←──┘
```

### 2.2 Componentes Existentes — Árbol de Directorios Real

> Árbol verificado contra el código fuente real del proyecto (capturas de VS Code).

```
proyecto-restaurante/
├── .vagrant/
├── Vagrantfile                         ← Infraestructura actual (NO modificar su lógica)
├── DOCS/                               ← Carpeta de documentación del proyecto
│
├── capasBack/
│   ├── package.json                    ← Dependencias compartidas de TODOS los microservicios
│   ├── package-lock.json
│   ├── node_modules/                   ← Módulos instalados a nivel raíz de capasBack
│   │
│   ├── setup_db_usuarios.js            ← Script de inicialización de dbUsuarios (crea tablas)
│   ├── setup_db_productos.js           ← Script de inicialización de dbProductos (crea tablas)
│   ├── setup_db_pedidos.js             ← Script de inicialización de dbPedidos (crea tablas)
│   │
│   ├── ms-usuarios/                    ← Microservicio Usuarios (Puerto 3001)
│   │   ├── controllers/
│   │   │   └── usuarioController.js    ← Lógica de negocio — NO modificar
│   │   ├── models/
│   │   │   └── usuarioModel.js         ← Queries SQL — NO modificar
│   │   ├── routes/                     ← Definición de rutas Express
│   │   ├── db.js                       ← Conexión MySQL propia de ms-usuarios — MODIFICAR env vars
│   │   └── index.js                    ← Entry point del servicio — SOLO agregar /health y /metrics
│   │
│   ├── ms-productos/                   ← Microservicio Productos (Puerto 3002)
│   │   ├── controllers/
│   │   │   └── productoController.js   ← Lógica de negocio — NO modificar
│   │   ├── models/
│   │   │   └── productoModel.js        ← Queries SQL — NO modificar
│   │   ├── routes/                     ← Definición de rutas Express
│   │   ├── db.js                       ← Conexión MySQL propia de ms-productos — MODIFICAR env vars
│   │   └── index.js                    ← Entry point del servicio — SOLO agregar /health y /metrics
│   │
│   └── ms-pedidos/                     ← Microservicio Pedidos (Puerto 3003)
│       ├── controllers/
│       │   └── pedidoController.js     ← Lógica de negocio + llamadas Axios — MODIFICAR URLs Axios
│       ├── models/
│       │   └── pedidoModel.js          ← Queries SQL — NO modificar
│       ├── routes/                     ← Definición de rutas Express
│       ├── db.js                       ← Conexión MySQL propia de ms-pedidos — MODIFICAR env vars
│       └── index.js                    ← Entry point del servicio — SOLO agregar /health y /metrics
│
└── capasFront/
    ├── admin.html                      ← Panel admin/staff — NO modificar
    ├── historial.html                  ← Historial de pedidos — NO modificar
    ├── index.html                      ← Menú + carrito del cliente — NO modificar
    ├── login.html                      ← Login — NO modificar
    ├── pedidos.html                    ← Checkout — NO modificar
    └── registro.html                   ← Registro — NO modificar
```

> **Diferencias críticas respecto a lo descrito en documentación anterior:**
> - Cada microservicio tiene su **propio `db.js` interno** (no hay un `db.js` compartido en `capasBack/`).
> - Cada microservicio tiene estructura **MVC completa**: `controllers/`, `models/`, `routes/`.
> - El `package.json` y `node_modules/` son **compartidos a nivel de `capasBack/`** — esto impacta la construcción del Dockerfile.
> - Los scripts `setup_db_*.js` son los **inicializadores de base de datos** — deben ejecutarse al levantar los contenedores MySQL.

### 2.3 Tecnologías Utilizadas

| Capa | Tecnología | Versión |
|------|-----------|---------|
| Backend | Node.js + Express | Express 5.2 |
| Base de datos | MySQL | (acceso vía mysql2/promise) |
| ORM/Driver | mysql2 | Pool de conexiones |
| HTTP inter-servicio | Axios | 1.6.8 |
| Logger | Morgan | dev mode |
| CORS | cors npm package | — |
| Frontend | HTML5 + JavaScript vanilla + Bootstrap | Bootstrap 5.3 |
| Servidor web | Apache2 | — |
| Infraestructura actual | Vagrant + VMware Desktop | — |
| Box VM | spox/ubuntu-arm (ARM64/Apple Silicon) | — |

### 2.4 Esquema de Base de Datos

#### `dbUsuarios` (en servidorUsuarios — 192.168.100.2)
```sql
CREATE TABLE usuarios (
  id        INT AUTO_INCREMENT PRIMARY KEY,
  nombre    VARCHAR(255) NOT NULL,
  email     VARCHAR(255) UNIQUE NOT NULL,
  password  VARCHAR(255) NOT NULL,
  telefono  VARCHAR(50),
  rol       ENUM('admin', 'staff', 'cliente') DEFAULT 'cliente'
);
```

#### `dbProductos` (en servidorMenu — 192.168.100.3)
```sql
CREATE TABLE productos (
  id          INT AUTO_INCREMENT PRIMARY KEY,
  nombre      VARCHAR(255) NOT NULL,
  precio      DECIMAL(10,2) NOT NULL,
  descripcion TEXT,
  imagen_url  VARCHAR(500),
  disponible  TINYINT(1) DEFAULT 1
);
```

#### `dbPedidos` (en servidorPedidos — 192.168.100.4)
```sql
CREATE TABLE pedidos (
  id         INT AUTO_INCREMENT PRIMARY KEY,
  id_usuario INT NOT NULL,
  total      DECIMAL(10,2),
  estado     ENUM('Pendiente','En preparación','Listo','Entregado','Cancelado') DEFAULT 'Pendiente',
  fecha      TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE pedido_detalles (
  id             INT AUTO_INCREMENT PRIMARY KEY,
  id_pedido      INT,
  id_producto    INT,
  cantidad       INT,
  precio_unitario DECIMAL(10,2)
);
```

### 2.5 Endpoints REST Existentes (NO MODIFICAR)

#### MS-Usuarios (:3001)
| Método | Ruta | Descripción |
|--------|------|-------------|
| POST | /api/usuarios/registro | Registrar usuario nuevo |
| POST | /api/usuarios/login | Autenticar usuario |
| GET | /api/usuarios | Listar usuarios (excluye admins) |
| GET | /api/usuarios/:id | Obtener usuario por ID |
| DELETE | /api/usuarios/:id | Eliminar usuario |

#### MS-Productos (:3002)
| Método | Ruta | Descripción |
|--------|------|-------------|
| GET | /api/productos | Listar todos los productos |
| GET | /api/productos/:id | Obtener producto por ID |
| POST | /api/productos | Crear nuevo producto |
| PUT | /api/productos/:id/disponibilidad | Cambiar disponibilidad |
| DELETE | /api/productos/:id | Eliminar producto |

#### MS-Pedidos (:3003)
| Método | Ruta | Descripción |
|--------|------|-------------|
| GET | /api/pedidos | Listar todos los pedidos (admin/staff) |
| GET | /api/pedidos/usuario/:id_usuario | Historial por usuario |
| POST | /api/pedidos | Crear pedido desde carrito |
| PUT | /api/pedidos/:id | Actualizar estado del pedido |
| DELETE | /api/pedidos/:id | Eliminar pedido |

### 2.6 Comunicación Inter-Microservicios Existente

El **MS-Pedidos** realiza llamadas REST con Axios a los otros dos servicios. Dado que el proyecto tiene estructura MVC, estas llamadas están en el **controlador**, no en `index.js`. Las URLs actualmente usan IPs Vagrant hardcodeadas y **DEBEN cambiarse** a nombres de servicio de Kubernetes:

```javascript
// ESTADO ACTUAL — en capasBack/ms-pedidos/controllers/pedidoController.js:
axios.get('http://192.168.100.2:3001/api/usuarios/' + id_usuario)
axios.get('http://192.168.100.3:3002/api/productos/' + id_producto)

// ESTADO OBJETIVO (nombres de servicio K8s via variables de entorno):
const MS_USUARIOS_URL = process.env.MS_USUARIOS_URL || 'http://ms-usuarios-service:3001';
const MS_PRODUCTOS_URL = process.env.MS_PRODUCTOS_URL || 'http://ms-productos-service:3002';
axios.get(`${MS_USUARIOS_URL}/api/usuarios/` + id_usuario)
axios.get(`${MS_PRODUCTOS_URL}/api/productos/` + id_producto)
```

---

## 3. REQUERIMIENTOS NUEVOS DETECTADOS

> Fuente exclusiva: `Entrega_Final.pdf` — Profesor Heberth Martinez

### REQ-1: Contenerización con Docker

**Qué pide:** Cada microservicio debe tener su propio `Dockerfile` para construir una imagen Docker. La aplicación debe poder ejecutarse como contenedores, no como procesos en VMs.

**Partes del sistema afectadas:**
- `capasBack/ms-usuarios/` → necesita su `Dockerfile`
- `capasBack/ms-productos/` → necesita su `Dockerfile`
- `capasBack/ms-pedidos/` → necesita su `Dockerfile`
- `capasFront/` → necesita su `Dockerfile` (Nginx para servir HTML estático)
- MySQL → usar imagen oficial `mysql:8` de Docker Hub (no crear Dockerfile propio)

**Qué NO debe tocarse:** La lógica interna de cada microservicio (`index.js`), los endpoints, las queries SQL.

---

### REQ-2: Despliegue en Kubernetes

**Qué pide:** La solución completa debe desplegarse y ejecutarse sobre Kubernetes. Se debe poder demostrar que los pods corren y los servicios están expuestos.

**Entornos permitidos (elegir uno):**
- Minikube (recomendado para demo local)
- Kind
- Docker Desktop con Kubernetes
- Clúster en la nube

**Manifiestos requeridos:**

| Archivo | Propósito |
|---------|-----------|
| `deployment.yaml` (uno por servicio) | Define los Pods y réplicas |
| `service.yaml` (uno por servicio) | Expone los microservicios dentro del clúster |
| `ingress.yaml` | Expone el frontend externamente |
| `configmap.yaml` | Variables de configuración no sensibles (DB_HOST, etc.) |
| `secret.yaml` | Variables sensibles (contraseñas de MySQL) |

**Componentes K8s que deben explicarse en la presentación:**
- Pods
- Deployments
- Services
- Ingress (o mecanismo de exposición equivalente)
- ConfigMaps y Secrets
- Namespaces (si aplican)

**Partes del sistema afectadas:**
- Todos los microservicios (requieren Deployment + Service cada uno)
- MySQL (requiere Deployment + Service + PersistentVolumeClaim)
- Frontend (requiere Deployment + Service + Ingress)
- `db.js` de cada microservicio (debe leer config desde variables de entorno, no hardcodeado)
- URLs Axios en ms-pedidos (deben usar nombres de servicio K8s, no IPs)

**Qué NO debe tocarse:** La lógica de rutas, controladores, modelos, consultas SQL, HTML del frontend.

---

### REQ-3: Monitoreo con Prometheus y Grafana

**Qué pide:** Implementar observabilidad. Prometheus debe recolectar métricas de los microservicios. Grafana debe mostrar un dashboard con esas métricas. Se deben mostrar evidencias de ambas herramientas funcionando.

**Partes del sistema afectadas:**
- Cada microservicio Node.js necesita exponer un endpoint `/metrics` usando la librería `prom-client`
- Prometheus se despliega en K8s y se configura para hacer scraping de los endpoints `/metrics`
- Grafana se despliega en K8s y se conecta a Prometheus como datasource

**Qué NO debe tocarse:** La lógica de negocio existente en los microservicios. El endpoint `/metrics` es ADICIONAL, no reemplaza nada.

**Mecanismos de alta disponibilidad, escalabilidad y recuperación:**
- Los Deployments deben tener `replicas: 2` (mínimo) para demostrar escalabilidad
- Deben configurarse `livenessProbe` y `readinessProbe` en los Deployments (requiere agregar endpoint `/health` a cada microservicio)
- Kubernetes maneja automáticamente la recuperación ante fallos si los probes fallan

---

### REQ-4: Dataset y Métrica con Apache Spark

**Qué pide:** Construir un dataset relacionado con el dominio de la aplicación, procesarlo con Apache Spark y generar al menos una métrica de interés que aporte valor al proyecto.

**El dataset puede ser:**
- Datos reales exportados de MySQL (tablas `pedidos`, `pedido_detalles`, `productos`, `usuarios`)
- Datos simulados alineados con el dominio del restaurante (formato CSV o JSON)
- Logs de los microservicios

**Formato de entrega:**
- Script Python o Notebook Jupyter con PySpark
- Dataset en archivo (CSV/JSON)
- Resultado de la métrica (puede ser print en consola o archivo de salida)
- Explicación breve de por qué la métrica aporta valor

**Partes del sistema afectadas:** NINGUNA del código existente. Spark es una herramienta de análisis externa, no reemplaza ni modifica la lógica transaccional.

---

### REQ-5: Diagrama de Arquitectura Completo

**Qué pide:** Un diagrama único que muestre TODOS los componentes: microservicios, bases de datos, K8s, Prometheus, Grafana, Spark, métricas, dataset, comunicaciones (síncronas/asíncronas), exposición interna/externa.

**Partes del sistema afectadas:** Solo documentación, no código.

---

### REQ-6: README con Instrucciones

**Qué pide:** Un archivo README con instrucciones claras para desplegar y validar la solución completa.

---

## 4. PLAN DE ADECUACIÓN DEL PROYECTO

### FASE 1 — Preparación del Código para Contenerización

**Objetivo:** Hacer que los microservicios lean configuración desde variables de entorno, sin tocar la lógica de negocio.

#### Paso 1.1 — Modificar `db.js` en cada microservicio

> **ATENCIÓN:** Cada microservicio tiene su **propio `db.js` interno**. No hay un `db.js` compartido. Hay que modificar los tres por separado:
> - `capasBack/ms-usuarios/db.js`
> - `capasBack/ms-productos/db.js`
> - `capasBack/ms-pedidos/db.js`

El cambio en los tres es idéntico en estructura, solo difiere el valor de `DB_NAME` en K8s:

```javascript
// ESTADO ACTUAL (hardcodeado en cada db.js):
const pool = mysql.createPool({
  host: '192.168.100.3',   // o .2 o .4 según el microservicio
  user: 'root',
  password: '0611',
  database: 'capasRestaurante',
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0
});

// ESTADO OBJETIVO (lee desde variables de entorno):
const pool = mysql.createPool({
  host: process.env.DB_HOST || 'localhost',
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD || '',
  database: process.env.DB_NAME || 'capasRestaurante',
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0
});
```

| Microservicio | Archivo a modificar | `DB_NAME` en K8s |
|--------------|---------------------|------------------|
| ms-usuarios | `capasBack/ms-usuarios/db.js` | `dbUsuarios` |
| ms-productos | `capasBack/ms-productos/db.js` | `dbProductos` |
| ms-pedidos | `capasBack/ms-pedidos/db.js` | `dbPedidos` |

#### Paso 1.2 — Modificar URLs Axios en `ms-pedidos/pedidoController.js`

> **ATENCIÓN:** Dado que el proyecto tiene estructura MVC, las llamadas Axios están en el **controller**, no en `index.js`. Buscar en `capasBack/ms-pedidos/controllers/pedidoController.js`.

Solo estas dos líneas cambian (el resto del controlador NO se toca):

```javascript
// ESTADO ACTUAL (IPs hardcodeadas de Vagrant):
const respUsuario = await axios.get(`http://192.168.100.2:3001/api/usuarios/${id_usuario}`);
const respProducto = await axios.get(`http://192.168.100.3:3002/api/productos/${id_producto}`);

// ESTADO OBJETIVO (nombres de servicio K8s via variables de entorno):
const MS_USUARIOS_URL = process.env.MS_USUARIOS_URL || 'http://ms-usuarios-service:3001';
const MS_PRODUCTOS_URL = process.env.MS_PRODUCTOS_URL || 'http://ms-productos-service:3002';

const respUsuario = await axios.get(`${MS_USUARIOS_URL}/api/usuarios/${id_usuario}`);
const respProducto = await axios.get(`${MS_PRODUCTOS_URL}/api/productos/${id_producto}`);
```

#### Paso 1.3 — Agregar endpoint `/health` a cada microservicio

Requerido para los liveness/readiness probes de K8s. Se agrega en cada `index.js` sin tocar las rutas existentes:

```javascript
// Agregar en cada ms-*/index.js, ANTES de app.listen():
app.get('/health', (req, res) => res.json({ status: 'ok' }));
```

#### Paso 1.4 — Agregar endpoint `/metrics` para Prometheus

Agregar `prom-client` al `package.json` de `capasBack/` (es compartido):

```bash
# Desde la carpeta capasBack/:
npm install prom-client
```

```javascript
// Agregar en cada ms-*/index.js, ANTES de app.listen():
const client = require('prom-client');
client.collectDefaultMetrics();
app.get('/metrics', async (req, res) => {
  res.set('Content-Type', client.register.contentType);
  res.end(await client.register.metrics());
});
```

#### Paso 1.5 — Usar los scripts `setup_db_*.js` para inicializar las bases de datos

Los archivos `capasBack/setup_db_usuarios.js`, `setup_db_productos.js` y `setup_db_pedidos.js` ya contienen la lógica de creación de tablas. En Docker/K8s, se usan como init containers o se ejecutan manualmente tras levantar MySQL. No modificarlos, solo asegurarse de ejecutarlos una vez al inicializar el entorno.

---

### FASE 2 — Crear Dockerfiles

> **PUNTO CRÍTICO:** El `package.json` y `node_modules/` están en `capasBack/` (nivel raíz compartido), NO dentro de cada microservicio. Los Dockerfiles deben construirse con **contexto en `capasBack/`**, no desde dentro de cada subcarpeta.

#### Dockerfile para cada Microservicio Node.js

Crear **un Dockerfile por microservicio**, ubicado **dentro de cada carpeta de microservicio**:

- `capasBack/ms-usuarios/Dockerfile`
- `capasBack/ms-productos/Dockerfile`
- `capasBack/ms-pedidos/Dockerfile`

El build context debe ser `capasBack/` para que el Dockerfile pueda acceder al `package.json` y `node_modules/` compartidos:

```dockerfile
# capasBack/ms-usuarios/Dockerfile
# IMPORTANTE: construir con: docker build -f ms-usuarios/Dockerfile -t ms-usuarios .
# desde la carpeta capasBack/ (el punto final = contexto capasBack/)

FROM node:18-alpine
WORKDIR /app

# Copiar dependencias compartidas desde capasBack/
COPY package*.json ./
RUN npm install --production

# Copiar solo el microservicio específico
COPY ms-usuarios/ ./ms-usuarios/

WORKDIR /app/ms-usuarios
EXPOSE 3001
CMD ["node", "index.js"]
```

```dockerfile
# capasBack/ms-productos/Dockerfile  (EXPOSE 3002, WORKDIR ms-productos)
# capasBack/ms-pedidos/Dockerfile    (EXPOSE 3003, WORKDIR ms-pedidos)
```

> **Resumen del patrón:** El `package.json` está en `capasBack/`, los microservicios están en subcarpetas. El Dockerfile copia ambos niveles. El comando `CMD ["node", "index.js"]` corre desde dentro de la carpeta del microservicio.

#### Dockerfile para el Frontend (Nginx)

Crear `capasFront/Dockerfile` (contexto = `capasFront/`):

```dockerfile
FROM nginx:alpine
COPY . /usr/share/nginx/html
EXPOSE 80
```

#### `docker-compose.yml` (para prueba local antes de K8s)

Crear en la raíz del proyecto (`proyecto-restaurante/docker-compose.yml`):

```yaml
version: '3.8'
services:
  mysql-usuarios:
    image: mysql:8
    environment:
      MYSQL_ROOT_PASSWORD: 0611
      MYSQL_DATABASE: dbUsuarios
    ports:
      - "3307:3306"

  ms-usuarios:
    build:
      context: ./capasBack          # Contexto = capasBack/ (tiene el package.json)
      dockerfile: ms-usuarios/Dockerfile
    environment:
      DB_HOST: mysql-usuarios
      DB_USER: root
      DB_PASSWORD: "0611"
      DB_NAME: dbUsuarios
    ports:
      - "3001:3001"
    depends_on:
      - mysql-usuarios

  mysql-productos:
    image: mysql:8
    environment:
      MYSQL_ROOT_PASSWORD: 0611
      MYSQL_DATABASE: dbProductos
    ports:
      - "3308:3306"

  ms-productos:
    build:
      context: ./capasBack
      dockerfile: ms-productos/Dockerfile
    environment:
      DB_HOST: mysql-productos
      DB_USER: root
      DB_PASSWORD: "0611"
      DB_NAME: dbProductos
    ports:
      - "3002:3002"
    depends_on:
      - mysql-productos

  mysql-pedidos:
    image: mysql:8
    environment:
      MYSQL_ROOT_PASSWORD: 0611
      MYSQL_DATABASE: dbPedidos
    ports:
      - "3309:3306"

  ms-pedidos:
    build:
      context: ./capasBack
      dockerfile: ms-pedidos/Dockerfile
    environment:
      DB_HOST: mysql-pedidos
      DB_USER: root
      DB_PASSWORD: "0611"
      DB_NAME: dbPedidos
      MS_USUARIOS_URL: "http://ms-usuarios:3001"
      MS_PRODUCTOS_URL: "http://ms-productos:3002"
    ports:
      - "3003:3003"
    depends_on:
      - mysql-pedidos
      - ms-usuarios
      - ms-productos

  frontend:
    build: ./capasFront
    ports:
      - "8080:80"
```

---

### FASE 3 — Crear Manifiestos de Kubernetes

#### Estructura de archivos K8s recomendada:

```
k8s/
├── namespace.yaml
├── configmap.yaml
├── secret.yaml
├── mysql-usuarios/
│   ├── deployment.yaml
│   ├── service.yaml
│   └── pvc.yaml
├── ms-usuarios/
│   ├── deployment.yaml
│   └── service.yaml
├── mysql-productos/
│   ├── deployment.yaml
│   ├── service.yaml
│   └── pvc.yaml
├── ms-productos/
│   ├── deployment.yaml
│   └── service.yaml
├── mysql-pedidos/
│   ├── deployment.yaml
│   ├── service.yaml
│   └── pvc.yaml
├── ms-pedidos/
│   ├── deployment.yaml
│   └── service.yaml
├── frontend/
│   ├── deployment.yaml
│   ├── service.yaml
│   └── ingress.yaml
├── monitoring/
│   ├── prometheus-configmap.yaml
│   ├── prometheus-deployment.yaml
│   ├── prometheus-service.yaml
│   ├── grafana-deployment.yaml
│   └── grafana-service.yaml
```

#### `configmap.yaml` (configuración no sensible):

```yaml
apiVersion: v1
kind: ConfigMap
metadata:
  name: microrestaurante-config
  namespace: microrestaurante
data:
  MS_USUARIOS_URL: "http://ms-usuarios-service:3001"
  MS_PRODUCTOS_URL: "http://ms-productos-service:3002"
```

#### `secret.yaml` (credenciales sensibles):

```yaml
apiVersion: v1
kind: Secret
metadata:
  name: mysql-secret
  namespace: microrestaurante
type: Opaque
data:
  MYSQL_ROOT_PASSWORD: MDYxMQ==  # base64 de "0611"
  DB_PASSWORD: MDYxMQ==
```

#### `ms-usuarios/deployment.yaml` (patrón replicable para los 3 microservicios):

```yaml
apiVersion: apps/v1
kind: Deployment
metadata:
  name: ms-usuarios
  namespace: microrestaurante
spec:
  replicas: 2
  selector:
    matchLabels:
      app: ms-usuarios
  template:
    metadata:
      labels:
        app: ms-usuarios
    spec:
      containers:
      - name: ms-usuarios
        image: microrestaurante/ms-usuarios:latest
        ports:
        - containerPort: 3001
        env:
        - name: DB_HOST
          value: "mysql-usuarios-service"
        - name: DB_USER
          value: "root"
        - name: DB_PASSWORD
          valueFrom:
            secretKeyRef:
              name: mysql-secret
              key: DB_PASSWORD
        - name: DB_NAME
          value: "dbUsuarios"
        livenessProbe:
          httpGet:
            path: /health
            port: 3001
          initialDelaySeconds: 30
          periodSeconds: 10
        readinessProbe:
          httpGet:
            path: /health
            port: 3001
          initialDelaySeconds: 10
          periodSeconds: 5
```

#### `ms-usuarios/service.yaml`:

```yaml
apiVersion: v1
kind: Service
metadata:
  name: ms-usuarios-service
  namespace: microrestaurante
spec:
  selector:
    app: ms-usuarios
  ports:
  - port: 3001
    targetPort: 3001
  type: ClusterIP
```

---

### FASE 4 — Monitoreo con Prometheus y Grafana

#### `prometheus-configmap.yaml` (scrape config):

```yaml
apiVersion: v1
kind: ConfigMap
metadata:
  name: prometheus-config
  namespace: microrestaurante
data:
  prometheus.yml: |
    global:
      scrape_interval: 15s
    scrape_configs:
      - job_name: 'ms-usuarios'
        static_configs:
          - targets: ['ms-usuarios-service:3001']
        metrics_path: '/metrics'
      - job_name: 'ms-productos'
        static_configs:
          - targets: ['ms-productos-service:3002']
        metrics_path: '/metrics'
      - job_name: 'ms-pedidos'
        static_configs:
          - targets: ['ms-pedidos-service:3003']
        metrics_path: '/metrics'
```

#### Deployment de Prometheus (imagen oficial):

```yaml
apiVersion: apps/v1
kind: Deployment
metadata:
  name: prometheus
  namespace: microrestaurante
spec:
  replicas: 1
  selector:
    matchLabels:
      app: prometheus
  template:
    metadata:
      labels:
        app: prometheus
    spec:
      containers:
      - name: prometheus
        image: prom/prometheus:latest
        ports:
        - containerPort: 9090
        volumeMounts:
        - name: config-volume
          mountPath: /etc/prometheus
      volumes:
      - name: config-volume
        configMap:
          name: prometheus-config
```

#### Deployment de Grafana:

```yaml
apiVersion: apps/v1
kind: Deployment
metadata:
  name: grafana
  namespace: microrestaurante
spec:
  replicas: 1
  selector:
    matchLabels:
      app: grafana
  template:
    metadata:
      labels:
        app: grafana
    spec:
      containers:
      - name: grafana
        image: grafana/grafana:latest
        ports:
        - containerPort: 3000
        env:
        - name: GF_SECURITY_ADMIN_PASSWORD
          value: "admin123"
```

**Métricas sugeridas para el dashboard de Grafana:**
- `http_requests_total` — total de requests por servicio
- `process_cpu_seconds_total` — uso de CPU de cada microservicio
- `nodejs_heap_used_bytes` — memoria heap de Node.js
- `http_request_duration_seconds` — latencia de requests

---

### FASE 5 — Dataset y Métrica con Apache Spark

#### Opción A: Datos reales exportados de MySQL

```bash
# Exportar tabla de pedidos desde MySQL:
mysqldump -u root -p0611 dbPedidos pedidos pedido_detalles > pedidos_export.sql
# O en CSV:
mysql -u root -p0611 -e "SELECT * FROM pedidos" dbPedidos > pedidos.csv
```

#### Opción B: Dataset simulado (recomendada para la entrega)

Crear `spark/dataset_pedidos.csv`:

```csv
id_pedido,id_usuario,id_producto,nombre_producto,categoria,cantidad,precio_unitario,total_pedido,estado,fecha
1,1,3,Bandeja Paisa,Comidas,2,18500,37000,Entregado,2026-04-01
2,2,1,Agua Postobón,Bebidas,3,2500,7500,Entregado,2026-04-01
3,1,2,Arepa de Choclo,Comidas,1,8000,8000,Pendiente,2026-04-02
...
```

#### Script PySpark (`spark/analisis_metricas.py`):

```python
from pyspark.sql import SparkSession
from pyspark.sql.functions import sum, count, avg, col, desc

# Inicializar Spark
spark = SparkSession.builder \
    .appName("MicroRestaurante — Análisis de Pedidos") \
    .master("local[*]") \
    .getOrCreate()

# Cargar dataset
df = spark.read.csv("dataset_pedidos.csv", header=True, inferSchema=True)

print("=== TOTAL DE REGISTROS PROCESADOS ===")
print(f"Total de registros en el dataset: {df.count()}")

print("\n=== MÉTRICA 1: Total de ingresos por categoría de producto ===")
ingresos_categoria = df.groupBy("categoria") \
    .agg(sum(col("cantidad") * col("precio_unitario")).alias("ingresos_total")) \
    .orderBy(desc("ingresos_total"))
ingresos_categoria.show()

print("\n=== MÉTRICA 2: Productos más pedidos ===")
productos_top = df.groupBy("nombre_producto") \
    .agg(sum("cantidad").alias("total_unidades_vendidas")) \
    .orderBy(desc("total_unidades_vendidas"))
productos_top.show()

print("\n=== MÉTRICA 3: Promedio de valor por pedido ===")
promedio = df.agg(avg("total_pedido").alias("ticket_promedio"))
promedio.show()

print("\n=== MÉTRICA 4: Pedidos por estado ===")
por_estado = df.groupBy("estado").count().orderBy(desc("count"))
por_estado.show()

spark.stop()
```

**Explicación del valor de las métricas:**
- **Ingresos por categoría:** Permite al restaurante saber si conviene más invertir en bebidas o comidas
- **Productos más pedidos:** Guía decisiones de stock e inventario de cocina
- **Ticket promedio:** KPI fundamental para evaluar la rentabilidad del negocio
- **Pedidos por estado:** Detecta cuellos de botella en la operación (muchos "Pendientes" = problema de cocina)

---

## 5. RESTRICCIONES TÉCNICAS

### 5.1 Lo que NO debe modificarse bajo ninguna circunstancia

| Componente | Restricción |
|-----------|-------------|
| Lógica de todos los endpoints REST | No cambiar rutas, métodos HTTP, estructura de request/response |
| Queries SQL en los modelos | No alterar las consultas a base de datos |
| Esquema de base de datos (tablas y columnas) | No agregar ni eliminar columnas |
| Archivos HTML del frontend (los 6) | No modificar el HTML ni el JavaScript del frontend |
| Roles de usuario (admin, staff, cliente) | No cambiar la lógica de autorización por roles |
| Flujo de creación de pedidos | La secuencia: validar usuario → insertar pedido → insertar detalles debe conservarse |
| Flujo de estados de pedido | Pendiente → En preparación → Listo → Entregado → Cancelado |

### 5.2 Dependencias que deben mantenerse

- `express`, `cors`, `morgan`, `mysql2` en los tres microservicios
- `axios` en `ms-pedidos` (para la comunicación inter-servicios)
- Bootstrap 5.3 en el frontend (CDN o local)
- MySQL como motor de base de datos (no migrar a otro motor)

### 5.3 Flujos que no deben alterarse

- El frontend llama directamente a los puertos de los microservicios (3001, 3002, 3003) — en K8s esto cambia a través del Ingress, pero la lógica JS del frontend NO se modifica (los Services de K8s exponen los mismos puertos)
- La comunicación inter-servicios del MS-Pedidos con MS-Usuarios y MS-Productos es REST síncrona con Axios — solo cambian las URLs, no el patrón de comunicación

### 5.4 Único cambio permitido en archivos de negocio existentes

| Archivo | Cambio permitido |
|---------|-----------------|
| `capasBack/db.js` (en cada microservicio) | Cambiar valores hardcodeados por `process.env.VARIABLE` |
| `capasBack/ms-pedidos/index.js` | Cambiar URLs Axios de IPs a variables de entorno |
| Todos los `ms-*/index.js` | AGREGAR endpoints `/health` y `/metrics` al final, sin modificar los existentes |

---

## 6. GUÍA PARA LA IA IMPLEMENTADORA

### 6.1 Cómo debe trabajar

1. **Leer primero, escribir después.** Antes de crear cualquier archivo, verifica qué ya existe en el proyecto. No reinventes lo que ya está implementado.

2. **Trabajar por fases.** Completar y validar cada fase antes de pasar a la siguiente:
   - Fase 1 (modificaciones mínimas de código) → Fase 2 (Dockerfiles) → Fase 3 (K8s manifests) → Fase 4 (Prometheus/Grafana) → Fase 5 (Spark)

3. **Preservar la funcionalidad.** Después de cada cambio, los endpoints deben seguir respondiendo igual. Un `GET /api/productos` debe devolver el mismo JSON que antes.

4. **Variables de entorno, no hardcode.** Toda configuración de infraestructura (IPs, contraseñas, nombres de host) debe leerse de variables de entorno o ConfigMaps de K8s.

5. **Nombres de servicio K8s consistentes.** Los nombres de los Services de Kubernetes deben coincidir exactamente con los que se usan en las variables de entorno de los microservicios:
   - Service de usuarios → `ms-usuarios-service`
   - Service de productos → `ms-productos-service`
   - Service de pedidos → `ms-pedidos-service`

### 6.2 Qué respetar

- **La API REST es inmutable.** Ningún cambio de infraestructura puede alterar los contratos de API existentes.
- **El frontend no se reescribe.** Los 6 archivos HTML son entregables que ya fueron evaluados y no deben tocarse.
- **MySQL es el motor de base de datos.** No migrar a PostgreSQL, MongoDB ni ningún otro.
- **Node.js + Express es el stack del backend.** No agregar frameworks adicionales.

### 6.3 Qué priorizar

1. Primero: que los tres microservicios funcionen como contenedores Docker con `docker-compose up`
2. Segundo: que funcionen en K8s y los pods estén Running
3. Tercero: que Prometheus reciba métricas y Grafana muestre el dashboard
4. Cuarto: que el script Spark genere la métrica correctamente
5. Último: el README y el diagrama de arquitectura

### 6.4 Qué evitar

- No crear un API Gateway nuevo (el proxy de Apache ya existe, en K8s el Ingress lo reemplaza)
- No implementar JWT ni autenticación nueva (está fuera del alcance de esta entrega)
- No agregar colas de mensajes (RabbitMQ, Kafka) — la comunicación síncrona con Axios se mantiene
- No agregar un frontend nuevo con React/Vue — el HTML estático existente se mantiene
- No crear bases de datos nuevas ni tablas nuevas (excepto las existentes en los scripts SQL de inicialización de MySQL)
- No modificar las consultas SQL de los modelos

### 6.5 Cómo mantener coherencia

- Los puertos internos de cada microservicio deben coincidir entre el `Dockerfile` (EXPOSE), el `Deployment` de K8s (containerPort) y el `Service` de K8s (targetPort)
- El `DB_NAME` en cada ConfigMap/Secret debe corresponder a la base de datos correcta: `dbUsuarios` para ms-usuarios, `dbProductos` para ms-productos, `dbPedidos` para ms-pedidos
- El campo `disponible` en la tabla `productos` es `TINYINT(1)`: el frontend lo filtra como `producto.disponible === 1` — no cambiar este tipo de dato

---

## 7. CHECKLIST FINAL DE CAMBIOS

### Modificaciones en código existente
- [ ] Modificar `capasBack/ms-usuarios/db.js` → leer `DB_HOST`, `DB_USER`, `DB_PASSWORD`, `DB_NAME` desde `process.env`
- [ ] Modificar `capasBack/ms-productos/db.js` → leer `DB_HOST`, `DB_USER`, `DB_PASSWORD`, `DB_NAME` desde `process.env`
- [ ] Modificar `capasBack/ms-pedidos/db.js` → leer `DB_HOST`, `DB_USER`, `DB_PASSWORD`, `DB_NAME` desde `process.env`
- [ ] Modificar URLs Axios hardcodeadas en `capasBack/ms-pedidos/controllers/pedidoController.js` → usar `process.env.MS_USUARIOS_URL` y `process.env.MS_PRODUCTOS_URL`
- [ ] Agregar endpoint `GET /health` en `capasBack/ms-usuarios/index.js`
- [ ] Agregar endpoint `GET /health` en `capasBack/ms-productos/index.js`
- [ ] Agregar endpoint `GET /health` en `capasBack/ms-pedidos/index.js`
- [ ] Instalar `prom-client` (desde `capasBack/`: `npm install prom-client`) y agregar endpoint `GET /metrics` en `capasBack/ms-usuarios/index.js`
- [ ] Agregar endpoint `GET /metrics` en `capasBack/ms-productos/index.js`
- [ ] Agregar endpoint `GET /metrics` en `capasBack/ms-pedidos/index.js`

### Archivos nuevos — Docker
- [ ] Crear `capasBack/ms-usuarios/Dockerfile` (build context = `capasBack/`)
- [ ] Crear `capasBack/ms-productos/Dockerfile` (build context = `capasBack/`)
- [ ] Crear `capasBack/ms-pedidos/Dockerfile` (build context = `capasBack/`)
- [ ] Crear `capasFront/Dockerfile` (Nginx, build context = `capasFront/`)
- [ ] Crear `docker-compose.yml` en la raíz `proyecto-restaurante/`
- [ ] Verificar que `docker-compose up` levanta todos los servicios sin errores
- [ ] Verificar que los endpoints responden: `curl http://localhost:3001/api/usuarios`, `curl http://localhost:3002/api/productos`

### Archivos nuevos — Kubernetes
- [ ] Crear `k8s/namespace.yaml`
- [ ] Crear `k8s/configmap.yaml`
- [ ] Crear `k8s/secret.yaml`
- [ ] Crear `k8s/mysql-usuarios/deployment.yaml` + `service.yaml` + `pvc.yaml`
- [ ] Crear `k8s/ms-usuarios/deployment.yaml` + `service.yaml`
- [ ] Crear `k8s/mysql-productos/deployment.yaml` + `service.yaml` + `pvc.yaml`
- [ ] Crear `k8s/ms-productos/deployment.yaml` + `service.yaml`
- [ ] Crear `k8s/mysql-pedidos/deployment.yaml` + `service.yaml` + `pvc.yaml`
- [ ] Crear `k8s/ms-pedidos/deployment.yaml` + `service.yaml`
- [ ] Crear `k8s/frontend/deployment.yaml` + `service.yaml` + `ingress.yaml`
- [ ] Validar que todos los pods están en estado `Running`: `kubectl get pods -n microrestaurante`
- [ ] Validar que los servicios están expuestos: `kubectl get services -n microrestaurante`

### Archivos nuevos — Monitoreo
- [ ] Crear `k8s/monitoring/prometheus-configmap.yaml`
- [ ] Crear `k8s/monitoring/prometheus-deployment.yaml` + `prometheus-service.yaml`
- [ ] Crear `k8s/monitoring/grafana-deployment.yaml` + `grafana-service.yaml`
- [ ] Verificar que Prometheus hace scraping de los tres microservicios (Status > Targets en UI de Prometheus)
- [ ] Crear dashboard en Grafana con al menos una métrica por microservicio
- [ ] Tomar evidencias: screenshot de Prometheus con targets UP, screenshot de dashboard Grafana

### Archivos nuevos — Spark
- [ ] Crear carpeta `spark/`
- [ ] Crear `spark/dataset_pedidos.csv` (datos reales exportados o simulados del dominio)
- [ ] Crear `spark/analisis_metricas.py` con PySpark
- [ ] Ejecutar el script y capturar el resultado de la métrica
- [ ] Documentar brevemente qué métrica se generó y por qué aporta valor

### Documentación
- [ ] Crear `k8s/README.md` con instrucciones: cómo construir imágenes, aplicar manifiestos, validar pods, acceder a la app
- [ ] Crear diagrama de arquitectura completo (Draw.io/Lucidchart) que incluya: microservicios, bases de datos, K8s components, Prometheus, Grafana, Spark, dataset, métricas, ingress, comunicaciones

---

## APÉNDICE — Comandos de Validación para la Presentación

```bash
# Verificar pods corriendo
kubectl get pods -n microrestaurante

# Verificar servicios
kubectl get services -n microrestaurante

# Ver logs de un microservicio
kubectl logs -l app=ms-usuarios -n microrestaurante

# Hacer port-forward para acceder a la app localmente
kubectl port-forward service/frontend-service 8080:80 -n microrestaurante

# Acceder a Prometheus
kubectl port-forward service/prometheus-service 9090:9090 -n microrestaurante

# Acceder a Grafana
kubectl port-forward service/grafana-service 3000:3000 -n microrestaurante

# Ejecutar script Spark (con Spark instalado localmente)
spark-submit spark/analisis_metricas.py

# Escalar un deployment horizontalmente
kubectl scale deployment ms-usuarios --replicas=3 -n microrestaurante

# Verificar que un pod se recupera automáticamente (simulación de fallo)
kubectl delete pod <nombre-pod-ms-usuarios> -n microrestaurante
kubectl get pods -n microrestaurante --watch
```

---

*Este documento fue generado a partir del análisis exhaustivo de los tres documentos del proyecto: Documentacion_Proyecto_web.pdf, DOCUMENTACION_TECNICA_DEFINITIVA.md y Entrega_Final.pdf. Todo su contenido deriva exclusivamente de esos tres documentos fuente.*
