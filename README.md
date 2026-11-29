# ALIMENTA — Medellín

**La comida merece una segunda oportunidad.**

ALIMENTA conecta establecimientos, consumidores y fundaciones para aprovechar excedentes alimentarios de forma controlada. Mercado inicial: Medellín, Colombia.

> **Estado:** desarrollo funcional en la rama `feat/alimenta-completion-21-30`. Esta ampliación **no está validada en producción**. La rama `main` conserva la última entrega verificada de la fase 20. No se deben recibir pedidos comerciales reales hasta completar las verificaciones de la lista de salida.

## Stack

- Monorepo: pnpm 12, Turborepo
- Web: Next.js 16, React 19, TypeScript, Tailwind CSS 4
- API: NestJS 12, Prisma 7, PostgreSQL
- Autenticación: JWT HS256 de 15 minutos y cookie HttpOnly en Next.js
- Pruebas: Vitest, oxlint, ESLint y compilaciones

## Funciones implementadas en esta rama

| Módulo | Operación |
|---|---|
| Identidad | Registro, inicio de sesión y perfil |
| Establecimientos | Solicitud de registro, verificación administrativa, inventario privado |
| Alimentos | Alta, precios, stock, fechas y condiciones de conservación |
| Publicación | Aprobación y retirada por administrador con historial de decisiones |
| Mercado | Catálogo público limitado a productos aprobados, con stock y fecha válidos |
| Reservas | Reserva atómica con decremento de stock, código de recogida, cancelación y confirmación |
| Fundaciones | Registro de organizaciones y verificación administrativa |
| Donaciones | Oferta, aceptación, entrega y cancelación con ajuste de inventario |
| Geolocalización | Ubicaciones de comercios verificadas y públicas solo con consentimiento |
| Notificaciones | Bandeja de avisos dentro de la aplicación |
| Analítica | Conteos reales de eventos confirmados y métricas privadas de comercio |

**Límites:** No hay cobro en línea, mensajería SMS/email, verificación sanitaria independiente, certificación de alimentos, logística automática ni despliegue productivo configurado. No se estiman alimentos salvados ni CO₂ sin metodología. Las reservas son de recogida coordinada, no ventas con pago integrado.

## Requisitos

- Node.js 24 y pnpm 12.11.2
- PostgreSQL compatible con Prisma 7
- Clonar repo y establecer `apps/api/.env` con `DATABASE_URL`, `SHADOW_DATABASE_URL`, `JWT_SECRET` seguro de al menos 32 caracteres
- `apps/web/.env.local` con `API_BASE_URL=http://127.0.0.1:3001`

Nunca subir archivos `.env` a Git.

## Desarrollo local (CMD, Windows)

```cmd
pnpm install
pnpm --filter api exec prisma validate
pnpm --filter api exec prisma migrate deploy
pnpm --filter api exec prisma generate
pnpm --filter api test
pnpm exec turbo run lint
pnpm exec turbo run build
pnpm dev
```

Las migraciones deben ejecutarse **primero en una base de datos de prueba y con respaldo verificado**. Si ya tienes la Fase 21 modificada localmente, guarda o confirma sus cambios antes de integrar esta rama.

## Rutas principales

| UI | Descripción |
|---|---|
| `/explorar` | Catálogo |
| `/reservas` | Reserva y recogida |
| `/establecimiento` | Mis comercios |
| `/establecimiento/productos` | Inventario |
| `/fundaciones` | Fundaciones |
| `/donaciones` | Ofertas y entregas |
| `/notificaciones` | Avisos |
| `/cerca-de-mi` | Descubrimiento con permiso de geolocalización |
| `/ubicacion-comercio` | Compartir ubicación del comercio voluntariamente |
| `/impacto` | Métricas |
| `/administracion` | Moderación administrativa |

La API NestJS se accede desde el navegador mediante el proxy de Next.js `/api/platform/[...segments]`, que usa una lista explícita de rutas y la cookie `HttpOnly`. Los roles y la pertenencia a cada recurso se verifican en NestJS.

## Publicación y seguridad alimentaria

Los alimentos nuevos o modificados de precio/información sanitaria quedan pendientes. Solo un administrador distinto del propietario puede aprobarlos. También se valida stock, conservación, fecha y precio en la operación; los filtros públicos ocultan alimentos caducados o agotados. La revisión de software **no sustituye** las comprobaciones de inocuidad y trazabilidad exigibles en Colombia.

## Licencia

**Todos los derechos reservados.** El repositorio público no concede permiso de uso, modificación ni distribución.

## Documentos

- [Verificaciones antes de salir a producción](docs/RELEASE_CHECKLIST.md)
- [Seguridad y privacidad](docs/SECURITY.md)
- [Roadmap y alcance real](docs/ROADMAP.md)
- [Operación y despliegue](docs/OPERATIONS.md)
