# 🚀 GUÍA DE EJECUCIÓN — SISTEMA MICRORESTAURANTE

> **Entorno objetivo:** Kubernetes con Docker Desktop (macOS)  
> **Namespace de Kubernetes:** `microrestaurante`  
> **Directorio raíz del proyecto:** `proyecto-restaurante/`

---

## ⚙️ REQUISITOS PREVIOS

Antes de comenzar, asegúrate de tener instaladas las siguientes herramientas:

| Herramienta | Versión mínima | Verificar con |
|---|---|---|
| Docker Desktop | 4.x | `docker --version` |
| Kubernetes (Docker Desktop) | Incluido | `kubectl version --client` |
| Node.js *(opcional, solo dev local)* | 18.x | `node --version` |

**Activar Kubernetes en Docker Desktop:**
1. Abre Docker Desktop.
2. Ve a ⚙️ *Settings* → *Kubernetes*.
3. Marca **"Enable Kubernetes"** y haz clic en **Apply & Restart**.
4. Espera a que el ícono de Kubernetes en la barra inferior se ponga en verde ✅.

---

## OPCIÓN A — Levantar con Kubernetes (Producción / Entrega)

Esta es la forma principal de ejecutar el proyecto. Todos los comandos se ejecutan desde la **raíz del proyecto**.

### Paso 1 — Construir las imágenes Docker

```bash
# Microservicio de Usuarios
docker build -f capasBack/ms-usuarios/Dockerfile -t microrestaurante/ms-usuarios:latest ./capasBack

# Microservicio de Productos
docker build -f capasBack/ms-productos/Dockerfile -t microrestaurante/ms-productos:latest ./capasBack

# Microservicio de Pedidos
docker build -f capasBack/ms-pedidos/Dockerfile -t microrestaurante/ms-pedidos:latest ./capasBack

# Frontend (Nginx)
docker build -f capasFront/Dockerfile -t microrestaurante/frontend:latest ./capasFront
```

> Espera a que cada `docker build` finalice antes de ejecutar el siguiente.

---

### Paso 2 — Aplicar la configuración base de Kubernetes

```bash
kubectl apply -f k8s/namespace.yaml
kubectl apply -f k8s/configmap.yaml
kubectl apply -f k8s/secret.yaml
```

---

### Paso 3 — Encender las bases de datos MySQL

```bash
kubectl apply -f k8s/mysql-usuarios/
kubectl apply -f k8s/mysql-productos/
kubectl apply -f k8s/mysql-pedidos/
```

Espera a que los tres pods de MySQL estén en estado `Running`:

```bash
kubectl get pods -n microrestaurante
# Repite hasta ver los tres pods de mysql con STATUS = Running
```

---

### Paso 4 — Inicializar las bases de datos (solo la primera vez)

> ⚠️ Este paso es **obligatorio la primera vez**. Los contenedores MySQL nacen vacíos; las tablas y el usuario admin deben crearse manualmente.

```bash
# Inicializar dbUsuarios (tablas + usuario admin)
kubectl exec -n microrestaurante deployment/mysql-usuarios -- mysql -uroot -p0611 -e \
"CREATE DATABASE IF NOT EXISTS dbUsuarios; USE dbUsuarios;
CREATE TABLE IF NOT EXISTS usuarios (
  id INT AUTO_INCREMENT PRIMARY KEY,
  nombre VARCHAR(100) NOT NULL,
  email VARCHAR(100) UNIQUE NOT NULL,
  password VARCHAR(100) NOT NULL,
  telefono VARCHAR(20),
  rol VARCHAR(20) DEFAULT 'Cliente'
);
REPLACE INTO usuarios (id, nombre, email, password, rol)
  VALUES (1, 'Admin', 'admin@restaurante.com', 'admin123', 'admin');"

# Inicializar dbProductos (tablas + datos de ejemplo)
kubectl exec -n microrestaurante deployment/mysql-productos -- mysql -uroot -p0611 -e \
"CREATE DATABASE IF NOT EXISTS dbProductos; USE dbProductos;
CREATE TABLE IF NOT EXISTS productos (
  id INT AUTO_INCREMENT PRIMARY KEY,
  nombre VARCHAR(100) NOT NULL,
  precio DECIMAL(10,2) NOT NULL,
  descripcion TEXT,
  imagen_url VARCHAR(255),
  disponible TINYINT DEFAULT 1
);
INSERT IGNORE INTO productos (id, nombre, precio, descripcion, imagen_url) VALUES
  (1, 'Hamburguesa Gourmet', 28900, 'Jugosa hamburguesa artesanal', 'https://placehold.co/600x400'),
  (2, 'Pizza Margherita', 24900, 'Con extra queso mozzarella', 'https://placehold.co/600x400'),
  (3, 'Limonada de Coco', 9900, 'Refrescante bebida tropical', 'https://placehold.co/600x400');"

# Inicializar dbPedidos (tablas vacías, se llenan con el uso)
kubectl exec -n microrestaurante deployment/mysql-pedidos -- mysql -uroot -p0611 -e \
"CREATE DATABASE IF NOT EXISTS dbPedidos; USE dbPedidos;
CREATE TABLE IF NOT EXISTS pedidos (
  id INT AUTO_INCREMENT PRIMARY KEY,
  id_usuario INT,
  total DECIMAL(10,2),
  estado ENUM('Pendiente','En preparación','Listo','Entregado','Cancelado'),
  fecha TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS pedido_detalles (
  id INT AUTO_INCREMENT PRIMARY KEY,
  id_pedido INT,
  id_producto INT,
  cantidad INT,
  precio_unitario DECIMAL(10,2)
);"
```

---

### Paso 5 — Encender microservicios, frontend y monitoreo

```bash
kubectl apply -f k8s/ms-usuarios/
kubectl apply -f k8s/ms-productos/
kubectl apply -f k8s/ms-pedidos/
kubectl apply -f k8s/frontend/
kubectl apply -f k8s/monitoring/
```

---

### Paso 6 — Verificar que todo esté corriendo

```bash
kubectl get pods -n microrestaurante
```

Deberías ver todos los pods con `STATUS = Running`:

```
NAME                             READY   STATUS    RESTARTS
frontend-xxxxx                   1/1     Running   0
ms-usuarios-xxxxx                1/1     Running   0
ms-productos-xxxxx               1/1     Running   0
ms-pedidos-xxxxx                 1/1     Running   0
mysql-usuarios-xxxxx             1/1     Running   0
mysql-productos-xxxxx            1/1     Running   0
mysql-pedidos-xxxxx              1/1     Running   0
prometheus-xxxxx                 1/1     Running   0
grafana-xxxxx                    1/1     Running   0
```

---

### 🌐 Acceder al Sistema

| Componente | URL |
|---|---|
| 🍽️ **Aplicación Web (Restaurante)** | http://localhost |
| 📊 **Prometheus (Métricas)** | http://localhost:9090 |
| 📈 **Grafana (Dashboard)** | http://localhost:30010 |

**Credenciales de Grafana:** usuario `admin` / contraseña `admin123`

**Credenciales de Admin del Restaurante:** email `admin@restaurante.com` / contraseña `admin123`

---

## OPCIÓN B — Levantar con Docker Compose (Desarrollo rápido)

Si quieres levantar el proyecto sin Kubernetes (más sencillo para desarrollo local):

```bash
# Desde la raíz del proyecto
docker-compose up --build
```

| Componente | URL local |
|---|---|
| 🍽️ **Aplicación Web** | http://localhost:8085 |
| 📊 **Prometheus** | http://localhost:9095 |
| 📈 **Grafana** | http://localhost:3005 |
| ms-usuarios API | http://localhost:4001/api/usuarios |
| ms-productos API | http://localhost:4002/api/productos |
| ms-pedidos API | http://localhost:4003/api/pedidos |

Para detener:

```bash
docker-compose down
```

> ⚠️ Con Docker Compose **no** se conservan los datos entre reinicios a menos que se configuren volúmenes explícitos. Esta opción es solo para pruebas rápidas.

---

## ⏸️ PAUSAR Y REANUDAR EL PROYECTO (Kubernetes)

### Pausar (apagar pods sin perder datos)

```bash
kubectl scale deployment --all --replicas=0 -n microrestaurante
```

Los datos en MySQL quedan guardados en sus volúmenes persistentes (PVCs).

### Reanudar

```bash
# Primero las bases de datos (esperar que estén Running antes de continuar)
kubectl scale deployment mysql-usuarios mysql-productos mysql-pedidos --replicas=1 -n microrestaurante

# Luego microservicios, frontend y monitoreo
kubectl scale deployment ms-usuarios ms-productos ms-pedidos frontend prometheus grafana --replicas=2 -n microrestaurante
```

> Espera 1-2 minutos después de reanudar para que MySQL esté disponible antes de abrir la aplicación.

### Apagar todo Docker Desktop

Si cierras Docker Desktop normalmente, Kubernetes guarda el estado automáticamente. Al volver a abrir Docker Desktop, todos los pods se reanudará solos sin necesidad de ejecutar ningún comando.

---

## 🔍 COMANDOS ÚTILES DE DIAGNÓSTICO

```bash
# Ver el estado de todos los pods
kubectl get pods -n microrestaurante

# Ver los logs de un microservicio
kubectl logs -l app=ms-usuarios -n microrestaurante
kubectl logs -l app=ms-productos -n microrestaurante
kubectl logs -l app=ms-pedidos -n microrestaurante

# Ver todos los servicios expuestos
kubectl get services -n microrestaurante

# Describir un pod específico (útil para errores)
kubectl describe pod <nombre-del-pod> -n microrestaurante

# Acceso directo a la API sin pasar por Nginx (para debug)
kubectl port-forward service/ms-usuarios-service 3001:3001 -n microrestaurante

# Acceder a Prometheus manualmente si el puerto no está expuesto
kubectl port-forward service/prometheus-service 9090:9090 -n microrestaurante

# Acceder a Grafana manualmente si el puerto no está expuesto
kubectl port-forward service/grafana-service 3000:3000 -n microrestaurante
```

---

## 📂 ESTRUCTURA DEL PROYECTO

```
proyecto-restaurante/
├── capasBack/
│   ├── ms-usuarios/       ← Microservicio Node.js/Express (puerto 3001)
│   ├── ms-productos/      ← Microservicio Node.js/Express (puerto 3002)
│   └── ms-pedidos/        ← Microservicio Node.js/Express (puerto 3003)
├── capasFront/            ← Frontend HTML/Bootstrap/Nginx
├── k8s/
│   ├── namespace.yaml
│   ├── configmap.yaml
│   ├── secret.yaml
│   ├── mysql-usuarios/    ← Deployment + Service + PVC
│   ├── mysql-productos/
│   ├── mysql-pedidos/
│   ├── ms-usuarios/       ← Deployment + Service
│   ├── ms-productos/
│   ├── ms-pedidos/
│   ├── frontend/          ← Deployment + Service + Ingress
│   └── monitoring/        ← Prometheus + Grafana
├── monitoring/
│   └── prometheus/        ← Configuración de scraping
├── docker-compose.yml     ← Alternativa de ejecución local
└── DOCS/
    ├── README_EJECUCION.md         ← Este archivo
    ├── DOCUMENTACION_TECNICA_DEFINITIVA.md
    ├── jmeter_results.csv          ← Resultados de pruebas de carga
    └── dataset_pedidos.csv         ← Dataset de análisis de negocio
```
