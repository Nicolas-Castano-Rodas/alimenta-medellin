# Checklist de salida a producción

- [ ] Todos los workflows de CI pasan, con generación Prisma, pruebas, lint y build.
- [ ] Migración de base de datos ejecutada sobre copia y restauración del respaldo probada.
- [ ] Pruebas E2E con PostgreSQL y múltiples usuarios reales de prueba (ADMIN, comercio, consumidor, fundación).
- [ ] Stock consistente ante reservas simultáneas, cancelaciones, donaciones y fallas de red.
- [ ] ADMIN no puede publicar sus propios productos ni omitir controles sanitarios.
- [ ] Productos con vencimiento pasado, sin conservación, sin stock o precio inválido no son públicos.
- [ ] Políticas de retiro y reingreso a revisión comprobadas con cambio de precio e información sanitaria.
- [ ] Códigos de recogida protegidos contra fuerza bruta, con límites por IP/cuenta.
- [ ] Se implementan expiración/abandono de reservas y liberación de stock según política.
- [ ] Consentimiento y privacidad para geolocalización y correo público de fundaciones.
- [ ] Documentos legales y procesos sanitarios revisados por responsables en Colombia.
- [ ] Recuperación de contraseña, revocación de sesiones y controles fuertes de ADMIN.
- [ ] Métricas no atribuyen desperdicio evitado o CO2 sin medición verificable.
- [ ] TLS, backups, monitoreo, alertas, rotación de secretos y límites de recursos.
- [ ] Pruebas de accesibilidad, móviles y navegadores, y política de soporte.
- [ ] Contratos con comercios/fundaciones y manejo de devoluciones y responsabilidades.
- [ ] Validación de reservas/entregas manuales antes de cobrar o iniciar operaciones comerciales.

**Estado:** NO APTO PARA PRODUCCIÓN hasta completar estas verificaciones.
