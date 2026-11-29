# Seguridad y privacidad de ALIMENTA

## Controles presentes

- Registro público crea únicamente usuarios CONSUMER; ADMIN no se concede desde la UI.
- Sesiones JWT de 15 minutos, cookie HttpOnly y SameSite=Lax en el proxy Next.js.
- NestJS verifica rol ADMIN desde PostgreSQL para la moderación.
- Autorización por propietario para productos, ubicaciones, reservas comerciales y donaciones.
- Las operaciones de inventario usan transacciones y condiciones de actualización para prevenir sobreventa.
- Precios, fechas, stock y estado publicado se validan nuevamente en el servidor.
- Auditoría inmutable de aprobaciones y retiros en ProductReview.
- Ubicación exacta compartida voluntariamente por el establecimiento.
- El proxy de sesión utiliza métodos y rutas permitidos expresamente.

## Pendiente antes de producción

1. Protección contra abuso: rate limiting para registro, acceso y códigos de recogida (especialmente intentos repetidos).
2. Bloqueo y recuperación de cuentas; segundo factor para administradores.
3. CSRF y controles de origen detrás del proxy real, rotación/revocación de sesiones, cookies Secure por HTTPS.
4. Respaldo cifrado, pruebas de restauración, retención y eliminación de datos personales y registros de auditoría.
5. Validación sanitaria independiente, trazabilidad, políticas de vencimiento (zona horaria), retiro de alimentos y respuesta a incidentes.
6. Políticas y avisos de tratamiento de datos de acuerdo con la legislación colombiana aplicable, incluyendo Ley 1581 de 2012.
7. Revisar que el código de recogida HMAC no sea enumerable: rate limits, monitoreo y bloqueo por intentos fallidos.
8. Pruebas integrales de concurrencia en PostgreSQL con varias reservas simultáneas y donaciones.
9. Verificar balances de stock bajo cancelaciones, entrega y estados terminales; pruebas E2E HTTP reales.
10. HTTPS, gestión de secretos, análisis de dependencias, registros y alertas operativas.

No despliegues claves de ejemplo ni uses cuentas ADMIN compartidas. El responsable del producto debe definir roles, términos y permisos de publicación.
