# Guía Completa de Despliegue en Windows
**Arquitectura de Microservicios con VirtualBox, Vagrant y phpMyAdmin**

Esta guía detalla los pasos **exactos** para montar, instalar y ejecutar el MicroRestaurante en un portátil con sistema operativo Windows, manteniendo la arquitectura de 3 máquinas virtuales (VMs) independientes, pero utilizando herramientas compatibles con x86.

---

## 1. ⚙️ Instalación de Prerrequisitos en Windows

Antes de iniciar el proyecto, necesitas instalar los siguientes programas base en tu portátil Windows (descarga la versión estándar e instala con "Siguiente, Siguiente"):

1. **Oracle VirtualBox**: Motor de máquinas virtuales (sustituye a VMware).
2. **Vagrant**: Automatizador de infraestructuras.
3. **Git Bash**: Te permite tener una terminal de comandos estilo Linux en Windows.

---

## 2. 📝 Adaptación del Código (Vagrantfile)

Tu código frontend (HTML) y backend (Node.js) es 100% compatible y no se toca. Sin embargo, debes abrir el archivo `Vagrantfile` de tu proyecto y adaptarlo para Windows. 

Debes cambiar tres cosas en cada máquina:
- Asegurar que el box sea `ubuntu/jammy64`.
- Quitar el bloque de `vmware_desktop`.
- Agregar el bloque de `virtualbox`.

**Ejemplo de cómo debe quedar el bloque de CADA máquina (`servidorUsuarios`, `servidorMenu`, `servidorPedidos`):**
```ruby
config.vm.define "servidorUsuarios" do |usuarios|
    usuarios.vm.box = "ubuntu/jammy64" 
    usuarios.vm.network "private_network", ip: "192.168.100.2"
    
    usuarios.vm.provider "virtualbox" do |vb| 
      vb.gui = false
      vb.memory = "1024"
      vb.cpus = 2
    end
end
```
*(Repite esto para las 3 máquinas en tu Vagrantfile, cambiando solo el nombre y la IP: .2, .3 y .4).*

---

## 3. 🚀 Encender la Infraestructura Base

1. Abre **Git Bash** en Windows.
2. Navega hasta la carpeta de tu proyecto (ej: `cd ~/Desktop/proyecto-restaurante`).
3. Ejecuta el comando para descargar Ubuntu y levantar los 3 servidores:
   ```bash
   vagrant up
   ```

---

## 4. 📦 Instalación de Dependencias Node (NPM)

Como es una computadora nueva, necesitas instalar las librerías de Node (Express, Axios, MySQL2) para que los microservicios y los scripts de base de datos funcionen.

1. Entra a una de las máquinas (la carpeta `/vagrant` está compartida para las tres, así que con hacerlo en una basta):
   ```bash
   vagrant ssh servidorUsuarios
   ```
2. Navega a la carpeta del backend:
   ```bash
   cd /vagrant/capasBack
   ```
3. Instala las dependencias:
   ```bash
   npm install
   ```

---

## 5. 🗄️ Instalación de MySQL y phpMyAdmin (En las 3 VMs)

Queremos base de datos y un gestor visual. Este paso se debe repetir **dentro de CADA UNA de las 3 máquinas** (`servidorUsuarios`, `servidorMenu` y `servidorPedidos`).

Entra a la máquina 1 (`vagrant ssh servidorUsuarios`) y ejecuta:
```bash
sudo apt update
sudo apt install mysql-server phpmyadmin -y
```

> **IMPORTANTE DURANTE LA INSTALACIÓN DE PHPMYADMIN:**
> - Saldrá una pantalla azul: Presiona **ESPACIO** para marcar `apache2` con un asterisco `[*]` y da ENTER.
> - ¿Configurar base de datos para phpmyadmin con dbconfig-common? **SÍ**.
> - Contraseña para phpmyadmin: Pon **`0611`**.

Una vez que termine, configura la clave maestra para que Node y phpMyAdmin no tengan conflictos de acceso:
```bash
sudo mysql -e "ALTER USER 'root'@'localhost' IDENTIFIED WITH mysql_native_password BY '0611'; FLUSH PRIVILEGES;"
```
*(Cierra sesión con `exit` y repite ESTE PASO COMPLETO entrando con ssh a las otras dos VMs).*

---

## 6. 🏗️ Creación de las Bases de Datos

Ya tienes los servidores de base de datos encendidos, pero están vacíos. Tienes que usar tus scripts de Node.js para crear la estructura (Tablas). 

Debes entrar por SSH a **CADA máquina específica y correr SU script**:

**En Servidor Usuarios (192.168.100.2):**
```bash
vagrant ssh servidorUsuarios
cd /vagrant/capasBack
node setup_db_usuarios.js
exit
```

**En Servidor Menu (192.168.100.3):**
```bash
vagrant ssh servidorMenu
cd /vagrant/capasBack
node setup_db_productos.js
exit
```

**En Servidor Pedidos (192.168.100.4):**
```bash
vagrant ssh servidorPedidos
cd /vagrant/capasBack
node setup_db_pedidos.js
exit
```

---

## 7. 🔌 Encendido de los Microservicios

Con las bases de datos funcionales, ya puedes encender los microservicios en sus dominios independientes para atender al cliente. Abre tres pestañas en tu Git Bash (una para cada VM):

**Pestaña 1 (servidorUsuarios):**
```bash
vagrant ssh servidorUsuarios
cd /vagrant/capasBack/ms-usuarios
node index.js
```

**Pestaña 2 (servidorMenu):**
```bash
vagrant ssh servidorMenu
cd /vagrant/capasBack/ms-productos
node index.js
```

**Pestaña 3 (servidorPedidos):**
```bash
vagrant ssh servidorPedidos
cd /vagrant/capasBack/ms-pedidos
node index.js
```

Con las 3 terminales corriendo, puedes abrir `http://localhost:8080/` en el navegador de Windows para pedir comida. El admin es `admin@restaurante.com` (password: `admin123`).

---

## 8. 👁️ Cómo usar phpMyAdmin (Gestión Visual)

Ahora que tienes phpMyAdmin, ya no tendrás que usar la consola negra de `mysql` para revisar qué pasa por dentro de tu sistema. 

Para gestionar tus datos de forma amigable (Borrar usuarios, modificar productos, revisar pedidos), abre **Google Chrome en Windows** y ve a las siguientes URL, dependiendo de qué microservicio quieras auditar:

- **Base de Datos de Usuarios:** [http://192.168.100.2/phpmyadmin](http://192.168.100.2/phpmyadmin)
- **Base de Datos de Menú:** [http://192.168.100.3/phpmyadmin](http://192.168.100.3/phpmyadmin)
- **Base de Datos de Pedidos:** [http://192.168.100.4/phpmyadmin](http://192.168.100.4/phpmyadmin)

**Credenciales de acceso web:**
- **Usuario:** root
- **Password:** 0611
