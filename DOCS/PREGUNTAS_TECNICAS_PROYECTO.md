# Preguntas Técnicas del Proyecto — Micro Restaurante

> Documento de respuesta a preguntas técnicas sobre la arquitectura del sistema.

---

## 1. ¿Tienen Volúmenes? ¿Para qué sirven?

**Sí, el proyecto usa Volúmenes Persistentes (Persistent Volume Claims — PVC) en Kubernetes.**

Los volúmenes se usan **exclusivamente en las bases de datos MySQL**, no en los microservicios. Existen 3 PVCs, uno por cada base de datos:

| PVC | Archivo | Tamaño | Modo de Acceso |
|-----|---------|--------|----------------|
| `mysql-usuarios-pvc` | `k8s/mysql-usuarios/pvc.yaml` | 1 Gi | ReadWriteOnce |
| `mysql-productos-pvc` | `k8s/mysql-productos/pvc.yaml` | 1 Gi | ReadWriteOnce |
| `mysql-pedidos-pvc` | `k8s/mysql-pedidos/pvc.yaml` | 1 Gi | ReadWriteOnce |

### ¿Por qué se usan volúmenes en las bases de datos?

Por naturaleza, los **Pods de Kubernetes son efímeros**: si un Pod muere o se reinicia, todo lo que tenía en memoria o disco interno **se borra**. Sin un volumen persistente, cada vez que MySQL se reiniciara perdería todos los datos (usuarios, productos, pedidos).

Al montar el PVC en `/var/lib/mysql` (la ruta donde MySQL guarda sus datos), garantizamos que:
- Los datos **sobreviven** a reinicios y fallos del Pod.
- La base de datos siempre arranca con los datos previamente almacenados.

```yaml
# Ejemplo del mysql-pedidos/deployment.yaml
volumeMounts:
  - name: mysql-storage
    mountPath: /var/lib/mysql   # Aquí MySQL guarda todo
volumes:
  - name: mysql-storage
    persistentVolumeClaim:
      claimName: mysql-pedidos-pvc
```

### ¿Por qué NO tienen volúmenes los microservicios (ms-usuarios, ms-productos, ms-pedidos)?

Porque los microservicios son **stateless** (sin estado). No guardan datos localmente; toda la información la persisten en su respectiva base de datos. Esto es un principio fundamental de la arquitectura de microservicios: separar la lógica de negocio del almacenamiento de datos.

---

## 2. ¿Qué herramientas usa el proyecto, dónde y por qué?

### 🐋 Docker
- **¿Dónde?** `docker-compose.yml`, `Dockerfile` en cada microservicio y en el frontend.
- **¿Para qué?** Contenerizar cada componente de la aplicación de forma independiente. Cada microservicio, base de datos y herramienta de monitoreo corre en su propio contenedor aislado.
- **¿Por qué Docker?** Es el estándar de la industria para empaquetar aplicaciones con todas sus dependencias, garantizando que el entorno de desarrollo sea idéntico al de producción ("funciona en mi máquina" deja de ser excusa). Además, es el formato de imagen que Kubernetes entiende y consume.

---

### 🟢 Node.js (con Express)
- **¿Dónde?** `capasBack/ms-usuarios/`, `capasBack/ms-productos/`, `capasBack/ms-pedidos/`
- **¿Para qué?** Implementar los tres microservicios del backend (API REST).
- **¿Por qué Node.js?** Es liviano, rápido para operaciones I/O (lectura/escritura a base de datos), y permite crear APIs REST de forma sencilla con Express. Su modelo asíncrono lo hace eficiente para manejar múltiples peticiones concurrentes, ideal para microservicios.

---

### 🗄️ MySQL 8
- **¿Dónde?** Tres instancias independientes: `dbUsuarios`, `dbProductos`, `dbPedidos` (en Docker Compose en puertos 3307, 3308, 3309; en Kubernetes como deployments separados).
- **¿Para qué?** Almacenar los datos de cada dominio de negocio de manera aislada: cada microservicio tiene **su propia base de datos**, siguiendo el patrón "database per service".
- **¿Por qué MySQL?** Es un motor de base de datos relacional maduro, confiable y con excelente soporte oficial en Docker. La imagen `mysql:8` es oficial y se integra nativamente con Kubernetes a través de PVCs.

---

### ☸️ Kubernetes (K8s)
- **¿Dónde?** Toda la carpeta `k8s/` con los manifiestos YAML de deployments, services, ingress, PVCs, ConfigMaps y Secrets.
- **¿Para qué?** Orquestar todos los contenedores en producción: gestionar el ciclo de vida de los Pods, escalar réplicas, manejar fallos automáticamente y exponer los servicios.
- **¿Por qué Kubernetes?** Proporciona:
  - **Alta disponibilidad** (reinicia Pods caídos automáticamente).
  - **Escalado horizontal** (múltiples réplicas por microservicio).
  - **Balanceo de carga interno** entre réplicas.
  - **Gestión declarativa** de la infraestructura mediante archivos YAML.

---

### 🌐 Nginx
- **¿Dónde?** Dentro del contenedor del frontend (`capasFront/nginx.conf`, `capasFront/Dockerfile`).
- **¿Para qué?** Servir los archivos estáticos del frontend (HTML, CSS, JS) y actuar como **proxy inverso**: redirige las peticiones `/api/usuarios`, `/api/productos` y `/api/pedidos` a sus respectivos microservicios.
- **¿Por qué Nginx?** Es extremadamente ligero y eficiente para servir contenido estático. Como proxy inverso, permite que el frontend tenga una sola dirección de acceso y Nginx se encarga de enrutar internamente al microservicio correcto.

```nginx
# capasFront/nginx.conf — Nginx como proxy inverso
location /api/pedidos {
    proxy_pass http://ms-pedidos-service:3003;
}
```

---

### 🔵 Prometheus
- **¿Dónde?** `monitoring/prometheus/prometheus.yml` (Docker Compose) y `k8s/monitoring/prometheus-configmap.yaml` + `prometheus-deployment.yaml` (Kubernetes).
- **¿Para qué?** Recolectar métricas de los tres microservicios cada 15 segundos, consultando el endpoint `/metrics` de cada uno. Almacena series de tiempo con datos como latencia, número de peticiones, uso de CPU/memoria, etc.
- **¿Por qué Prometheus?** Es el estándar de facto para monitoreo en entornos Kubernetes. Se integra nativamente con Grafana y es capaz de "hacer scraping" (recolección activa) de métricas desde los microservicios sin necesidad de agentes externos.

---

### 📊 Grafana
- **¿Dónde?** `k8s/monitoring/grafana-deployment.yaml` y en Docker Compose.
- **¿Para qué?** Visualizar en dashboards las métricas recolectadas por Prometheus. Permite crear gráficas en tiempo real del comportamiento del sistema.
- **¿Por qué Grafana?** Es la herramienta de visualización más popular para métricas de Prometheus. Con dashboards preconfigurados permite detectar visualmente cuellos de botella, picos de tráfico y degradación del servicio.

---

### 🟣 Vagrant
- **¿Dónde?** `Vagrantfile` en la raíz del proyecto.
- **¿Para qué?** Provisionar máquinas virtuales locales para el entorno de desarrollo. Define 3 VMs con IPs privadas fijas:
  - `192.168.100.2` → Servidor de Usuarios
  - `192.168.100.3` → Servidor de Menú/Productos
  - `192.168.100.4` → Servidor de Pedidos
- **¿Por qué Vagrant?** Permite simular una infraestructura de servidores distribuidos en la máquina local sin necesidad de hardware adicional. En este caso se configuró para funcionar con VMware en Mac con Apple Silicon (ARM64).

---

### 🔑 Kubernetes Secrets y ConfigMaps
- **¿Dónde?** `k8s/secret.yaml` y `k8s/configmap.yaml`.
- **¿Para qué?**
  - **Secrets**: Almacenar credenciales sensibles (contraseña de MySQL) de forma segura, sin exponerlas en el código fuente.
  - **ConfigMaps**: Almacenar configuración no sensible (URLs de los microservicios) que los pods leen como variables de entorno.
- **¿Por qué?** Separar la configuración del código es una buena práctica (principio 12-Factor App). Las Secrets se encodean en base64 y Kubernetes las inyecta de forma segura en los contenedores.

---

## 3. ¿Tienen Balanceo de Carga? ¿Cuál es?

**Sí, el proyecto implementa balanceo de carga en dos niveles:**

### Nivel 1: Kubernetes Service (Balanceo interno entre réplicas)

Cada microservicio tiene **2 réplicas** (Pods) corriendo simultáneamente:

| Microservicio | Réplicas | Archivo |
|---------------|----------|---------|
| `ms-usuarios` | 2 | `k8s/ms-usuarios/deployment.yaml` |
| `ms-productos` | 2 | `k8s/ms-productos/deployment.yaml` |
| `ms-pedidos` | 2 | `k8s/ms-pedidos/deployment.yaml` |
| `frontend` | 2 | `k8s/frontend/deployment.yaml` |

Cada microservicio tiene un **Kubernetes Service** asociado. El Service actúa como un balanceador de carga interno usando **round-robin** por defecto: distribuye las peticiones entrantes entre todas las réplicas sanas del mismo microservicio.

```
Cliente → Service (ms-pedidos-service:3003) 
             ↓ Round-Robin
         ┌────────────────────┐
         │  Pod 1 (ms-pedidos) │
         │  Pod 2 (ms-pedidos) │
         └────────────────────┘
```

El tipo de Service usado es **NodePort** para los microservicios, lo que permite acceso externo desde el nodo de Kubernetes.

---

### Nivel 2: NGINX Ingress Controller (Balanceo de entrada al clúster)

El archivo `k8s/frontend/ingress.yaml` define un **Ingress con NGINX Ingress Controller** que:
1. Recibe todo el tráfico HTTP entrante al clúster.
2. Enruta según el path de la URL al servicio correspondiente:

| Path | Servicio destino |
|------|-----------------|
| `/api/usuarios` | `ms-usuarios-service:3001` |
| `/api/productos` | `ms-productos-service:3002` |
| `/api/pedidos` | `ms-pedidos-service:3003` |
| `/` (raíz) | `frontend-service:80` |

3. NGINX también balancea entre las múltiples réplicas del frontend (2 Pods).

---

## 4. ¿Qué usan para cuellos de botella y problemas de rendimiento?

### 🩺 Health Checks (Liveness y Readiness Probes)

Todos los microservicios tienen configurados dos tipos de sondas de salud en Kubernetes:

```yaml
# Ejemplo en ms-pedidos/deployment.yaml
livenessProbe:
  httpGet:
    path: /health
    port: 3003
  initialDelaySeconds: 30
  periodSeconds: 10        # Verifica cada 10 segundos

readinessProbe:
  httpGet:
    path: /health
    port: 3003
  initialDelaySeconds: 10
  periodSeconds: 5         # Verifica cada 5 segundos
```

- **Liveness Probe**: Si un Pod deja de responder, Kubernetes lo **reinicia automáticamente**.
- **Readiness Probe**: Kubernetes **no envía tráfico** a un Pod hasta que esté listo. Si un Pod se vuelve lento o no responde, se saca del balanceo automáticamente mientras se recupera.

Esto previene que un cuello de botella en una réplica afecte al resto del sistema.

---

### 📈 Prometheus + Grafana (Observabilidad)

Para **detectar** cuellos de botella antes de que causen problemas:

- **Prometheus** recolecta métricas cada 15 segundos desde `/metrics` de cada microservicio: latencia de peticiones, número de errores, tiempo de respuesta, uso de recursos.
- **Grafana** visualiza estas métricas en dashboards, permitiendo identificar qué microservicio está bajo presión (por ejemplo, ms-pedidos respondiendo más lento de lo normal).

---

### 🔄 Múltiples Réplicas (Escalado Horizontal)

Tener **2 réplicas** de cada microservicio significa que:
- Si una réplica queda saturada, la otra absorbe el tráfico.
- Si una réplica falla, el sistema sigue operando sin interrupción.
- El balanceo de carga del Service distribuye las peticiones evitando que una sola instancia sea el cuello de botella.

---

### 🐋 Healthcheck en Docker Compose

En el entorno de Docker Compose (desarrollo local), las bases de datos tienen **healthchecks** configurados:

```yaml
healthcheck:
  test: ["CMD", "mysqladmin", "ping", "-h", "localhost"]
  interval: 3s
  timeout: 3s
  retries: 10
```

Los microservicios **dependen** de que la base de datos esté sana (`condition: service_healthy`) antes de arrancar, evitando errores de conexión al inicio que causarían fallos en cascada.

---

## Resumen General

| Pregunta | Respuesta |
|----------|-----------|
| ¿Tienen volúmenes? | ✅ Sí — 3 PVCs para persistencia de datos MySQL |
| ¿Tienen balanceo de carga? | ✅ Sí — Kubernetes Service (round-robin) + NGINX Ingress |
| ¿Qué usan contra cuellos de botella? | Liveness/Readiness Probes + Prometheus/Grafana + Múltiples réplicas |
| ¿Qué herramienta sirve el frontend? | Nginx (como servidor estático y proxy inverso) |
| ¿Cómo se virtualizan los servidores? | Vagrant con VMware (3 VMs para desarrollo) |
| ¿Cómo se gestiona la configuración? | ConfigMaps (URLs) y Secrets (contraseñas) de Kubernetes |
