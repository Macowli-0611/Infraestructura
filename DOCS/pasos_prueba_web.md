# Pasos para Probar la Web del MicroRestaurante

Este documento expone los pasos estructurados que debes realizar en el sistema (Front-end) para corroborar que todas las interacciones fluyen correctamente hacia tus nuevos microservicios independientes.

## 1. Módulo de Usuarios
- **Registrar una cuenta nueva**: 
  - Dirígete a la ventana de registro de tu web.
  - Ingresa los datos y envía el formulario.
  - *Comprobación invisible*: Este paso llama a `MS-USUARIOS` y debe insertar datos en `dbUsuarios`. Si el registro de acceso te redirecciona exitosamente o expone un mensaje verde, está listo.
- **Iniciar sesión (Login)**:
  - Inicia sesión con la cuenta recién creada.
  - O usa el acceso de administrador por defecto: **admin@restaurante.com** / **admin123**.
  - *Comprobación*: Asegura que se retenga tu token o datos de sesión en tu navegador, confirmando que la base de datos de usuarios funciona.

## 2. Módulo de Menú y Productos
- **Visualizador del Menú**:
  - Ingresa a la pantalla principal donde el usuario ve el listado de productos/platos.
  - *Comprobación invisible*: El Front-end hará `GET` a `MS-PRODUCTOS` (`192.168.100.3:3002`). Todos los platos deben aparecer listados y con imagen, verificando que la conexión y migración de `dbProductos` fue exitosa.

## 3. Módulo de Pedidos y Carrito (Prueba de Integración Completa)
- **Añadir al Carrito**:
  - Selecciona varios platos y súmalos a tu canasta/carrito con sus respectivas cantidades.
- **Confirmación del Pedido**:
  - Da clic al botón de finalizar la compra o tramitar el pedido.
  - *Comprobación invisible fundamental*: En este instante, `MS-PEDIDOS` recibe el formulario y hace solicitudes HTTP internas a `MS-USUARIOS` (para validar tu ID) y a `MS-PRODUCTOS` (para consultar los precios actuales de cada platillo) antes de grabar la factura. **Un mensaje de éxito en tu web significa que la comunicación API-REST asincrónica (Axios) funcionó perfectamente.**

## 4. Módulo de Historial / Roles
- **Historial del Cliente (Si existe en tu app)**:
  - Dirígete a "Mis pedidos" como usuario regular.
  - Asegúrate de lograr visualizar los nombres de los platos comprados, para verificar que se llenaron los `pedido_detalles`.
- **Panel de Administrador (Vista General)**:
  - Si tienes un dashboard como `admin`, entra al sistema de administración de pedidos.
  - *Comprobación*: Deberían listarse los pedidos mostrando el monto total y **el nombre del cliente** que hizo la compra (`MS-PEDIDOS` recupera esto conectándose a la API REST de `MS-USUARIOS`).
  - Intenta cambiar el estado a un pedido (ej: de "Pendiente" a "En Preparación"). 

Si sigues este flujo de forma natural y ninguna pantalla sufre de un tiempo de carga infinito o pantalla en blanco, la separación a microservicios se habrá integrado de manera transparente e inmaculada.
