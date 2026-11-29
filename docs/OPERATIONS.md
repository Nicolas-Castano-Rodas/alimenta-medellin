# Operación y despliegue

## Local

1. Instala PostgreSQL y crea las bases `alimenta_db` y `alimenta_shadow_db` con roles de mínimo privilegio.
2. Copia `apps/api/.env.example` en `apps/api/.env` y completa conexiones y secreto JWT aleatorio de 32+ caracteres.
3. Establece `API_BASE_URL=http://127.0.0.1:3001` en `apps/web/.env.local`.
4. Ejecuta `pnpm install`, `pnpm --filter api exec prisma validate`, `pnpm --filter api exec prisma migrate deploy`, `pnpm --filter api exec prisma generate`.
5. Ejecuta `pnpm --filter api test`, `pnpm exec turbo run lint`, `pnpm exec turbo run build`, y `pnpm dev`.

## Producción (pendiente de realizar)

- API NestJS tras un proxy TLS. Configura `HOST=0.0.0.0` para un contenedor o plataforma cloud y un `PORT` asignado.
- Frontend Next.js con `API_BASE_URL` privado, nunca secreto en variables `NEXT_PUBLIC_*`.
- PostgreSQL de producción independiente y con respaldos automáticos.
- Aplicar migraciones con `prisma migrate deploy` durante el release; no usar `db push` en producción.
- No activar pagos hasta implementar PSP, webhooks idempotentes, conciliación y términos.
- La ubicación, la mensajería y los avisos sanitarios requieren sus propias políticas de consentimiento.
- Validar políticas de privacidad, tratamiento de datos y protocolos sanitarios antes de operar.

## Limitaciones operativas actuales

- Las reservas se retienen un máximo configurable de 15 a 1440 minutos (120 por defecto). NestJS revisa vencimientos al iniciar y cada minuto mientras el proceso está activo; la liberación de existencias es transaccional. Si el proceso se detiene, las reservas vencidas permanecen pendientes hasta la siguiente ejecución. No hay confirmación de pago.
- No se automatizan ni documentan las comunicaciones por email/SMS.
- El mapa se consulta bajo permiso del navegador y consume recursos de OpenStreetMap de terceros.
- Las notificaciones son internas, no push.
- La analítica resume eventos registrados, no impacto ambiental certificado.
- Configura `RESERVATION_HOLD_MINUTES` entre 15 y 1440 en `apps/api/.env`; si no se establece, se usan 120 minutos. No ejecutes la API mediante funciones efímeras que no garanticen la ejecución del temporizador.

## Revisión de cambios locales

La última versión publicada de `main` corresponde a la Fase 20. Antes de mezclar esta rama, prepara un commit de tus cambios locales de la Fase 21, revisa diferencias de `admin.controller.ts` y `products.service.ts`, crea un respaldo de PostgreSQL y ejecuta todo el checklist de lanzamiento.
