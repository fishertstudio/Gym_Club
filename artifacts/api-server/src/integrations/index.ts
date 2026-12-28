/**
 * Adaptadores para integraciones futuras. Modos: disabled (por defecto) o mock.
 * Para conectar un proveedor real, implementa la interfaz y selecciónalo en esta capa.
 */
import { logger } from "../lib/logger";

export type Mode = "disabled" | "mock";
export const modeOf = (variable: string): Mode => (process.env[variable] === "mock" ? "mock" : "disabled");

export interface NotificationAdapter {
  send(channel: "email" | "whatsapp" | "sms", template: "bienvenida" | "confirmacion" | "alerta", memberCode: string): Promise<void>;
}
export interface CrmAdapter {
  syncLead(lead: { memberCode: string; planId: string; branchId: string }): Promise<void>;
}
/** Base para SSO corporativo (SAML u OIDC). */
export interface SsoAdapter {
  authorizationUrl(state: string): string | null;
  verifyCallback(params: Record<string, string>): Promise<{ email: string } | null>;
}

export const notifications: NotificationAdapter = {
  async send(channel, template, memberCode) {
    if (modeOf("NOTIFICATIONS_MODE") === "mock") logger.info({ channel, template, memberCode }, "Notificación simulada");
  },
};
export const crm: CrmAdapter = {
  async syncLead(lead) {
    if (modeOf("CRM_MODE") === "mock") logger.info(lead, "Sincronización CRM simulada");
  },
};
export const sso: SsoAdapter = {
  authorizationUrl: () => null,
  verifyCallback: async () => null,
};

export function integrationStatus() {
  return [
    { id: "payments", name: "Pagos y facturación recurrente", mode: modeOf("PAYMENTS_MODE"), description: "Webhook firmado e idempotente para activar o suspender socios.", envVars: ["PAYMENTS_MODE", "PAYMENTS_WEBHOOK_SECRET"] },
    { id: "access", name: "Control de acceso y torniquetes", mode: modeOf("ACCESS_CONTROL_MODE"), description: "Valida credenciales por sede y registra asistencias.", envVars: ["ACCESS_CONTROL_MODE", "ACCESS_CONTROL_API_KEY"] },
    { id: "notifications", name: "Correo, WhatsApp y SMS", mode: modeOf("NOTIFICATIONS_MODE"), description: "Mensajes transaccionales (sin proveedor real conectado).", envVars: ["NOTIFICATIONS_MODE"] },
    { id: "crm", name: "CRM, ERP y convenios B2B", mode: modeOf("CRM_MODE"), description: "Sincronización de leads y empresas aliadas.", envVars: ["CRM_MODE"] },
    { id: "sso", name: "Identidad corporativa (SSO)", mode: "disabled" as const, description: "Interfaz preparada para SAML u OIDC; requiere implementar el adaptador.", envVars: [] },
  ];
}
