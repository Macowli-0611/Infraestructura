# Instrucciones Detalladas de Despliegue en Kubernetes
## Proyecto MicroRestaurante

Este documento explica **paso a paso** cómo levantar el proyecto desde cero en tu máquina local.

> [!IMPORTANT]
> **¿Debo usar las Máquinas Virtuales de Vagrant?**
> **NO**. Para esta entrega final, la arquitectura ha cambiado. Ya no necesitas levantar las máquinas de Vagrant con VMware. Todo el sistema correrá usando **contenedores Docker** orquestados por **Kubernetes**.

---

## 0. Requisitos Previos

Antes de ejecutar cualquier comando, asegúrate de tener instalado e iniciado tu entorno de Kubernetes. Puedes usar **Minikube** o **Docker Desktop**.

**Si usas Minikube:**
1. Abre una terminal.
2. Inicia el clúster con el comando:
   ```bash
   minikube start
   ```
3. Conecta tu terminal al Docker interno de Minikube (esto es VITAL para que Minikube encuentre las imágenes que vamos a construir):
   ```bash
   eval $(minikube docker-env)
   ```

**Si usas Docker Desktop:**
1. Abre la aplicación "Docker Desktop".
2. Ve a *Settings* (Ajustes) > *Kubernetes* y asegúrate de que "Enable Kubernetes" esté marcado.

---

## 1. Construir las imágenes Docker

Ahora vamos a "empaquetar" el código fuente en imágenes de Docker.
**Ubicación:** Abre tu terminal y asegúrate de estar parado en la carpeta raíz del proyecto:
`/Users/usuario/Desktop/Universidad/4 Semestre/Redes/zeida/proyecto-restaurante`

Ejecuta uno por uno los siguientes comandos en esa terminal:

```bash
# 1. Construir el Microservicio de Usuarios
docker build -f capasBack/ms-usuarios/Dockerfile -t microrestaurante/ms-usuarios:latest ./capasBack

# 2. Construir el Microservicio de Productos
docker build -f capasBack/ms-productos/Dockerfile -t microrestaurante/ms-productos:latest ./capasBack

# 3. Construir el Microservicio de Pedidos
docker build -f capasBack/ms-pedidos/Dockerfile -t microrestaurante/ms-pedidos:latest ./capasBack

# 4. Construir el Frontend
docker build -f capasFront/Dockerfile -t microrestaurante/frontend:latest ./capasFront
```
*Espera a que cada comando termine (verás mensajes de descarga y construcción) antes de lanzar el siguiente.*

---

## 2. Aplicar Manifiestos de Kubernetes

Con las imágenes listas, vamos a decirle a Kubernetes que inicie todos los componentes. Sigue en la misma terminal y ejecuta:

```bash
# Paso A: Crear el espacio de trabajo (Namespace), las configuraciones (ConfigMap) y las contraseñas (Secret)
kubectl apply -f k8s/namespace.yaml
kubectl apply -f k8s/configmap.yaml
kubectl apply -f k8s/secret.yaml

# Paso B: Encender las Bases de Datos MySQL
kubectl apply -f k8s/mysql-usuarios/deployment.yaml
kubectl apply -f k8s/mysql-productos/deployment.yaml
kubectl apply -f k8s/mysql-pedidos/deployment.yaml
```

**¡ALTO AHÍ! 🛑**
Es importante que las bases de datos estén listas antes de continuar. Revisa su estado con este comando:
```bash
kubectl get pods -n microrestaurante
```
*Espera hasta que en la columna `STATUS` veas `Running` para los tres pods de MySQL.*

Una vez estén `Running`, es OBLIGATORIO crear las tablas iniciales, ya que los contenedores nacen completamente vacíos:

```bash
# Paso B.5: Inicializar las Bases de Datos (Estructura y Datos Iniciales)
kubectl exec -n microrestaurante deployment/mysql-productos -- mysql -uroot -p0611 -e "CREATE DATABASE IF NOT EXISTS dbProductos; USE dbProductos; CREATE TABLE IF NOT EXISTS productos (id INT AUTO_INCREMENT PRIMARY KEY, nombre VARCHAR(100) NOT NULL, precio DECIMAL(10,2) NOT NULL, descripcion TEXT, imagen_url VARCHAR(255), disponible TINYINT DEFAULT 1); INSERT IGNORE INTO productos (id, nombre, precio, descripcion, imagen_url) VALUES (1, 'Hamburguesa Gourmet', 15.00, 'Deliciosa', 'https://placehold.co/600x400'), (2, 'Pizza Margarita', 20.00, 'Con extra queso', 'https://placehold.co/600x400');"

kubectl exec -n microrestaurante deployment/mysql-usuarios -- mysql -uroot -p0611 -e "CREATE DATABASE IF NOT EXISTS dbUsuarios; USE dbUsuarios; CREATE TABLE IF NOT EXISTS usuarios (id INT AUTO_INCREMENT PRIMARY KEY, nombre VARCHAR(100) NOT NULL, email VARCHAR(100) UNIQUE NOT NULL, password VARCHAR(100) NOT NULL, telefono VARCHAR(20), rol VARCHAR(20) DEFAULT 'Cliente'); REPLACE INTO usuarios (id, nombre, email, password, rol) VALUES (1, 'Admin', 'admin@restaurante.com', 'admin123', 'admin');"

kubectl exec -n microrestaurante deployment/mysql-pedidos -- mysql -uroot -p0611 -e "CREATE DATABASE IF NOT EXISTS dbPedidos; USE dbPedidos; CREATE TABLE IF NOT EXISTS pedidos (id INT AUTO_INCREMENT PRIMARY KEY, id_usuario INT, total DECIMAL(10,2), estado ENUM('Pendiente', 'En preparación', 'Listo', 'Entregado', 'Cancelado'), fecha TIMESTAMP DEFAULT CURRENT_TIMESTAMP); CREATE TABLE IF NOT EXISTS pedido_detalles (id INT AUTO_INCREMENT PRIMARY KEY, id_pedido INT, id_producto INT, cantidad INT, precio_unitario DECIMAL(10,2));"
```

Ahora sí, enciende el resto del sistema:

```bash
# Paso C: Encender los Microservicios Node.js y el Frontend
kubectl apply -f k8s/ms-usuarios/
kubectl apply -f k8s/ms-productos/
kubectl apply -f k8s/ms-pedidos/
kubectl apply -f k8s/frontend/

# Paso D: Encender el Monitoreo (Prometheus y Grafana)
kubectl apply -f k8s/monitoring/
```

---

## 3. Validar el Despliegue

Para confirmar que **TODO** se levantó correctamente, ejecuta:
```bash
kubectl get pods -n microrestaurante
```
Deberías ver una lista con los pods de: frontend (2), ms-pedidos (2), ms-productos (2), ms-usuarios (2), mysql-pedidos (1), mysql-productos (1), mysql-usuarios (1), prometheus (1) y grafana (1). Todos deben decir `Running`.

---

## 4. Cómo Acceder a la Aplicación (Docker Desktop)

El proyecto utiliza un sistema profesional de enrutamiento. **Nginx** está configurado en el contenedor del frontend como un **Proxy Inverso**. Esto significa que tanto la página web como los microservicios (`/api/...`) comparten el mismo punto de entrada en el puerto 80.

Al usar Docker Desktop con servicios de tipo **LoadBalancer**, Kubernetes mapea automáticamente el puerto 80 a tu `localhost`.

### 🌐 Acceso al Frontend y APIs (El restaurante)
👉 Abre tu navegador web y entra a: [http://localhost](http://localhost)

### 📊 Acceso a Prometheus
👉 Abre tu navegador web y entra a: [http://localhost:9090](http://localhost:9090)

### 📈 Acceso a Grafana
👉 Abre tu navegador web y entra a: [http://localhost:30010](http://localhost:30010)
- **Usuario**: `admin`
- **Contraseña**: `admin123`

---

## 5. Cómo Apagar y Encender el Proyecto (Pausar el trabajo)

Si deseas dejar de trabajar hoy y continuar otro día, tienes dos opciones:

### Opción 1: La manera más fácil (Recomendada)
Al usar Docker Desktop, el estado de tu clúster de Kubernetes se guarda automáticamente.
- **Para apagar:** Simplemente cierra la aplicación **Docker Desktop** (Click derecho en el ícono de la ballena -> *Quit Docker Desktop*). Esto apagará la máquina virtual y liberará tu memoria RAM.
- **Para encender:** Vuelve a abrir **Docker Desktop**. Kubernetes se iniciará automáticamente y levantará todos los pods, servicios y bases de datos exactamente como los dejaste. **¡No tienes que volver a ejecutar ningún comando ni inicializar bases de datos!**

### Opción 2: Liberar recursos sin cerrar Docker (Comandos K8s)
Si quieres mantener Docker Desktop abierto para otras cosas pero quieres apagar el proyecto MicroRestaurante para liberar memoria RAM:

- **Para apagar (Pausar):**
  Puedes "apagar" los pods reduciendo sus réplicas a cero con el siguiente comando:
  ```bash
  kubectl scale deployment --all --replicas=0 -n microrestaurante
  ```
  *(Tus datos de MySQL están seguros en sus volúmenes)*

- **Para encender (Reanudar):**
  Vuelve a escalar los pods a su cantidad original:
  ```bash
  # Prender bases de datos y monitoreo (1 réplica)
  kubectl scale deployment mysql-usuarios mysql-productos mysql-pedidos prometheus grafana --replicas=1 -n microrestaurante
  
  # Prender microservicios y frontend (2 réplicas)
  kubectl scale deployment ms-usuarios ms-productos ms-pedidos frontend --replicas=2 -n microrestaurante
  ```
  *Nota: Espera un par de minutos después de reanudar para que las bases de datos estén listas antes de entrar a la web.*
