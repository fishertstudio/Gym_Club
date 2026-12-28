# Guía de operación

## Cambiar nombre, logo, colores y sedes
Edita `artifacts/api-server/src/config/site.ts` y reinicia o vuelve a publicar.
- `brand.name`, `brand.accentColor`, `brand.backgroundColor`, `brand.surfaceColor`, `brand.defaultBranchId`
- `brand.logoUrl`: copia el archivo en `artifacts/gym-web/public/` y pon por ejemplo `/logo.svg`
- `branches`: sedes y horarios. No borres una sede que ya tenga socios.
- Testimonios, cifras, preguntas y textos legales están en el mismo archivo y son de ejemplo.
- Los precios y planes se editan en /admin (Planes); el archivo solo define la carga inicial.

## Cuentas administrativas
- Desarrollo: admin@demo.local, recepcion@demo.local, analista@demo.local con contraseña `CambiaEsto!2026`. Es obligatorio cambiarla en el primer ingreso.
- Producción: no se crean cuentas demo. Define ADMIN_BOOTSTRAP_EMAIL y ADMIN_BOOTSTRAP_PASSWORD en Secrets, publica, ingresa, cambia la contraseña y borra esos secretos.

## Rotar secretos y credenciales
- Contraseña propia: /admin > Mi seguridad (revoca las demás sesiones).
- Personal que sale: /admin > Equipo, desactivar o revocar sesiones.
- Firmas de QR: cambia QR_SIGNING_SECRET y reinicia (invalida los QR pendientes).
- MFA_ENCRYPTION_SECRET / SESSION_SECRET: si no existe MFA_ENCRYPTION_SECRET, cambiar SESSION_SECRET deja inservibles los MFA configurados. Desactiva MFA antes de rotar.
- Código de acceso de un socio: ficha del socio > regenerar.

## Activar integraciones
| Integración | Variables | Qué falta para producción |
|---|---|---|
| Pagos | PAYMENTS_MODE, PAYMENTS_WEBHOOK_SECRET | Adaptar firma y eventos al proveedor (Stripe, Mercado Pago, Wompi, PayU) |
| Torniquetes | ACCESS_CONTROL_MODE, ACCESS_CONTROL_API_KEY | Configurar el equipo para llamar POST /api/integrations/access/validate |
| Correo / WhatsApp / SMS | NOTIFICATIONS_MODE | Implementar NotificationAdapter y una cola de envío |
| CRM / ERP | CRM_MODE | Implementar CrmAdapter |
| SSO | ninguna | Implementar SsoAdapter y sus rutas |

Hoy `mock` es el único modo activo posible: no envía ni cobra nada real.

Webhook de pagos: POST /api/integrations/payments/webhook con cabeceras x-timestamp (segundos) y x-signature = HMAC-SHA256 hex de `timestamp.cuerpo`; cuerpo {"id","type":"payment.approved"|"payment.overdue","memberCode"}.

## Migraciones
El esquema está en `lib/db/src/schema/` y las migraciones SQL en `lib/db/drizzle/`. En desarrollo: `pnpm --filter @workspace/db run push`. En producción, Publicar aplica los cambios de esquema.
