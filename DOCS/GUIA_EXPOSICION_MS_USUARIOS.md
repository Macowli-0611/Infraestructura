# 🗣️ GUÍA DE EXPOSICIÓN: Microservicio de Usuarios (MS-Usuarios)

Este documento es tu "Acordeón" o "Cheat Sheet" para defender y explicar el microservicio de Usuarios durante tu exposición. Está diseñado en lenguaje sencillo, directo y con las respuestas listas para las preguntas trampa de los profesores.

---

## 🎤 1. Cómo presentarlo (El Resumen de 30 segundos)

*Si te toca hablar de este servicio, empieza diciendo esto:*

> "El Microservicio de Usuarios es el módulo independiente encargado de toda la autenticación y registro del restaurante. Funciona bajo el puerto **3001** en su propia máquina virtual aislada (`192.168.100.2`). 
> 
> No solo le da servicio a nuestra página web sirviendo inicios de sesión, sino que también actúa como validador interno: cuenta con su propia base de datos (`dbUsuarios`) y orquesta peticiones de otros microservicios que necesitan comprobar, por ejemplo, los datos de un cliente al momento de hacer un pedido."

---

## 🛣️ 2. Cómo explicar el código sin leerlo (El Flujo fácil)

*Si te piden: "Explícame cómo funciona el login a nivel de código":*

1.  **"Todo entra por el enrutador (`usuarioRoutes.js`):"** El frontend envía el email y contraseña, y Express capta que es una petición `POST` al endpoint `/login`.
2.  **"El Controlador hace la magia (`usuarioController.js`):"** Aquí el sistema le pide a la base de datos si el email existe.
    *   Si no existe → Respondemos error `401`.
    *   Si existe → Comprobamos que la contraseña del frontend coincida con la de la base de datos.
3.  **"El Filtro de Seguridad ('Desestructuración'):"** Cuando el login es correcto, mi código recorta la contraseña del objeto usuario antes de enviarlo respondiendo de regreso, garantizando que el Frontend recibe los datos (rol, email, id) limpios y seguros.

---

## 🎯 3. PREGUNTAS FRECUENTES Y RESPUESTAS LISTAS

Aquí tienes las respuestas a las preguntas que seguro te harán los profesores:

### ❓ Pregunta 1: *"Veo que tienes un llamado a `192.168.100.2:3001/api/usuarios` en vez de usar `localhost`. ¿Por qué?"*
**💥 Tu Respuesta:**
> "Porque implementamos una arquitectura distribuida real gestionada por Vagrant y sub-redes. Si yo uso `localhost` dentro de la máquina virtual del microservicio de pedidos, el servicio buscará a los usuarios *dentro de sí mismo* y fallará. La IP `192.168...` es la dirección de red privada de la máquina virtual `servidorUsuarios`. Es indispensable para la comunicación entre dos servidores distintos, en este caso, usando la librería **Axios** para peticiones síncronas."

### ❓ Pregunta 2: *"¿Qué pasa si configuro mal la tabla y el MS-Usuarios se cae? ¿Se cae todo el restaurante?"*
**💥 Tu Respuesta:**
> "Esa es la ventaja principal de los microservicios. Si MS-Usuarios cae, nadie nuevo puede registrarse ni hacer log-in. Y no se pueden confirmar *nuevos* pedidos. **PERO**, el menú de productos (MS-Productos) seguirá funcionando a la perfección porque está en otro servidor, por lo tanto los clientes pueden seguir navegando e interactuando con la web. Si fuera un monolito, el restaurante entero quedaría fuera de línea."

### ❓ Pregunta 3: *"Noto que las contraseñas se almacenan limpias, sin encriptar. ¿Es esto seguro para la empresa?"*
**💥 Tu Respuesta:**
> *(Sé honesto, es un punto de mejora y saber aceptarlo te da puntos como arquitecto)*.
> "Actualmente el sistema usa un almacenamiento en texto plano para mantener el MVP (Producto Mínimo Viable) simple por motivos de la práctica. Sin embargo, ya tenemos mapeada la mejora de seguridad: el siguiente paso sería implementar la librería `bcrypt` en el `usuarioController` para aplicar un *hash* a la contraseña antes de guardarla, y devolver un *JWT (JSON Web Token)* para el control de sesiones en lugar de validaciones planas y localStorage."

### ❓ Pregunta 4: *"¿Dónde defines las relaciones en la base de datos? ¿Existe un Foreign Key a usuarios dentro de pedidos?"*
**💥 Tu Respuesta:**
> "No existen Foreign Keys físicas en SQL. En sistemas monolíticos sí van juntas, pero aquí aplicamos el patrón **Database-per-Service** (Base de datos por servicio). Puesto que `dbUsuarios` está físicamente en un servidor y `dbPedidos` en otro, nosotros controlamos la 'Integridad Referencial' *lógicamente en el código*. Cuando alguien hace un pedido, mi MS-Pedidos contacta via API REST al MS-Usuarios para preguntar si ese usuario existe antes de permititir la creación del pedido."

### ❓ Pregunta 5: *"¿Qué patrón de software usaste para organizar la estructura dentro de las carpetas de MS-Usuarios?"*
**💥 Tu Respuesta:**
> "Sigue un patrón **MVC (Model-View-Controller)** adaptado para backend (alguien también puede decirle Arquitectura de 3 Capas). Las Rutas actúan de delegadores, el Controlador (`usuarioController.js`) alberga la lógica de negocio validando si la data es la correcta, y el Modelo (`usuarioModel.js`) encapsula únicamente las "queries" de lenguaje SQL `INSERT` `SELECT`, logrando que nada se revuelva."
