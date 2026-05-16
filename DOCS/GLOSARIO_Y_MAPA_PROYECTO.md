# 🗺️ Mapa de Componentes y Glosario del Proyecto
**Arquitectura: Microservicios Distribuidos con Patrón MVC**

Este documento explica la función de cada archivo en tu proyecto después de la refactorización a MVC. Todos los archivos actuales son necesarios para el correcto funcionamiento o la documentación del sistema.

---

## 🏗️ Carpeta Raíz (`/`)
- **`Vagrantfile`**: El "arquitecto" de tu infraestructura. Define cómo se crean las 3 máquinas virtuales, sus IPs y recursos.
- **`MANUAL_ARQUITECTONICO_SENIOR.md`**: Documentación técnica detallada para sustentación de alto nivel.
- **`DOCS/`**: Carpeta que centraliza los manuales de usuario, pruebas y guías de Windows/VirtualBox.
- **`capasFront/`**: Contiene la interfaz web (HTML/JS) que el cliente ve en el navegador.
- **`capasBack/`**: El núcleo del sistema (Microservicios).

---

## 🛠️ Carpeta Backend (`/capasBack`)

### Scripts de Inicialización
- **`setup_db_usuarios.js`**: Crea la base de datos `dbUsuarios` y el admin maestro en la VM1.
- **`setup_db_productos.js`**: Crea la tabla de productos y el menú inicial en la VM2.
- **`setup_db_pedidos.js`**: Crea las tablas de órdenes y detalles en la VM3.

### Microservicios (`ms-usuarios`, `ms-productos`, `ms-pedidos`)
Cada uno tiene ahora esta estructura profesional:

1.  **`index.js`**: El "Portero". Recibe las peticiones HTTP y las deriva a las Rutas.
2.  **`db.js`**: El "Cable". Establece la conexión técnica con el servidor MySQL local.
3.  **`routes/`**: El "Mapa de Calles". Define qué URLs existen (ej: `/login`, `/registro`).
4.  **`controllers/`**: El "Cerebro". Contiene la lógica de qué hacer con los datos (ej: "¿La contraseña es correcta?").
5.  **`models/`**: El "Bibliotecario". Es el único que escribe y lee de la base de datos usando SQL.

---

## 🎨 Carpeta Frontend (`/capasFront`)
- **`index.html`**: Página principal donde los clientes ven el menú.
- **`login.html`**: Formulario de acceso al sistema.
- **`registro.html`**: Formulario para crear cuentas nuevas.
- **`admin.html`**: Panel de control para el administrador (gestión de platos y pedidos).
- **`pedidos.html`**: Vista del carrito y confirmación de compra.
- **`historial.html`**: Donde el cliente ve sus órdenes pasadas.

---

## ❓ Preguntas Frecuentes

### ¿Hay algún archivo que ya NO sea necesario?
- **`capasBack/start-all.js`**: Ya no es útil porque ahora ejecutas cada microservicio por separado en su propia máquina virtual.
- **`scratch/`**: Si aún existe esta carpeta, puedes borrarla. Solo fueron archivos de prueba que usé yo durante el diagnóstico.

### ¿Hay que cambiar algo en el Front-end?
**NO.** Rotundamente no. He diseñado la refactorización MVC para que sea "transparente". 
- Aunque movimos el código de lugar por dentro, las URLs (`http://localhost:3001...`) y lo que el servidor responde (JSON) sigue siendo **exactamente igual**.
- Tu frontend es totalmente compatible con la nueva estructura.

---

## 💡 Consejo para tu Sustentación
Si te preguntan por la estructura, puedes decir:
> "Hemos separado el proyecto en **3 microservicios independientes** con **bases de datos aisladas**. Para cada microservicio, aplicamos el patrón **MVC** para que el código sea limpio y fácil de mantener: los **Modelos** manejan el SQL, los **Controladores** la lógica de negocio y las **Rutas** los endpoints de la API."
