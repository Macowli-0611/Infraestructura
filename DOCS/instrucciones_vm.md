# Guía de Despliegue en 3 Máquinas Virtuales (Arquitectura Ideal)

Hemos configurado el proyecto para que cada microservicio sea 100% independiente, con su propio servidor y su propia base de datos. Sigue estos pasos exactos para ponerlo en marcha:

## 1. Reiniciar Infraestructura
Como hemos cambiado la configuración de red en el `Vagrantfile`, debes aplicar los cambios:
```bash
vagrant reload
```

## 2. Preparación e Inicialización de Bases de Datos (En las 3 VMs)
Es **obligatorio** que las 3 máquinas virtuales tengan el servidor MySQL instalado localmente (`sudo apt update && sudo apt install mysql-server -y`). 

Para evitar errores de acceso ("Access Denied"), debes configurar el usuario root de MySQL en cada VM con este comando:
```bash
sudo mysql -e "ALTER USER 'root'@'localhost' IDENTIFIED WITH mysql_native_password BY '0611'; FLUSH PRIVILEGES;"
```

Una vez configurada la clave, ejecuta el script de base de datos correspondiente **dentro de cada máquina específica**:
- **En Servidor Usuarios (.2)**: `node /vagrant/capasBack/setup_db_usuarios.js`
- **En Servidor Menu (.3)**: `node /vagrant/capasBack/setup_db_productos.js`
- **En Servidor Pedidos (.4)**: `node /vagrant/capasBack/setup_db_pedidos.js`

## 3. Instalación de Dependencias
Asegúrate de haber corrido `npm install` al menos una vez en la carpeta compartida `capasBack` para que todas las máquinas tengan acceso a `axios`.

## 4. Encendido de Microservicios (1 por cada Máquina)

### En Servidor Usuarios (.2):
```bash
cd /vagrant/capasBack/ms-usuarios
node index.js
```

### En Servidor Menu (.3):
```bash
cd /vagrant/capasBack/ms-productos
node index.js
```

### En Servidor Pedidos (.4):
```bash
cd /vagrant/capasBack/ms-pedidos
node index.js
```

## 5. Prueba en el Navegador
Abre tu navegador en `http://localhost:8080`.
- El frontend ahora hablará con los puertos 3001, 3002 y 3003 de manera directa.
- El error 503 debería haber desaparecido por completo porque ya no dependemos del proxy de Apache para las APIs.

---
**IMPORTANTE SOBRE CREDENCIALES**:
- El acceso administrativo por defecto es: **admin@restaurante.com** / **admin123**.
- Los usuarios registrados previamente en local **no aparecerán** en las VMs. Debes registrarlos de nuevo usando el formulario de `registro.html` para que se guarden en la base de datos distribuida.

**Nota sobre Independencia**: Ahora cada servicio tiene su propia base de datos dentro de su VM. Si borras un usuario en la máquina .2, el servicio de pedidos en la máquina .4 se enterará vía API, no por base de datos, cumpliendo al 100% con el requisito de la profesora.
