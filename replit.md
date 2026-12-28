# Web corporativa de gimnasios ([NOMBRE DEL GYM])

Sitio público, registro de socios con QR firmado, cuenta del socio y portal /admin. Interfaz en español (Colombia, COP).

## Run & Operate

- `pnpm --filter @workspace/api-server run dev` — run the API server (port 5000)
- `pnpm run typecheck` — full typecheck across all packages
- `pnpm run build` — typecheck + build all packages
- `pnpm --filter @workspace/api-spec run codegen` — regenerate API hooks and Zod schemas from the OpenAPI spec
- `pnpm --filter @workspace/db run push` — push DB schema changes (dev only)
- Required env: `DATABASE_URL` — Postgres connection string

## Stack

- pnpm workspaces, Node.js 24, TypeScript 5.9
- API: Express 5
- DB: PostgreSQL + Drizzle ORM
- Validation: Zod (`zod/v4`), `drizzle-zod`
- API codegen: Orval (from OpenAPI spec)
- Build: esbuild (CJS bundle)

## Where things live

- Marca, sedes y textos: `artifacts/api-server/src/config/site.ts`
- Frontend: `artifacts/gym-web` · Contrato: `lib/api-spec/openapi.yaml` · Esquema: `lib/db/src/schema/`
- Operación, rotación de secretos e integraciones: `docs/OPERACION.md`

## Architecture decisions

- Autenticación propia (pedida por el usuario): Argon2id, sesiones en BD, TOTP, tres roles.
- CSRF por verificación de mismo origen; en desarrollo las cookies son SameSite=None + Partitioned para la vista previa.
- Integraciones solo en modo disabled/mock.

## Product

Planes, sedes, registro por QR o web, cuenta del socio, panel con métricas, socios, planes, bitácora y equipo.

## User preferences

- Cambios quirúrgicos: no modificar ajustes ya aprobados.

## Gotchas

- Las cuentas demo solo se crean con NODE_ENV=development.

## Pointers

- See the `pnpm-workspace` skill for workspace structure, TypeScript setup, and package details
