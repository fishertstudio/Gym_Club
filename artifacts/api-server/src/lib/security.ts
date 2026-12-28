import { argon2, createCipheriv, createDecipheriv, createHash, createHmac, randomBytes, randomInt, timingSafeEqual } from "node:crypto";

function secretFor(purpose: "qr" | "mfa"): Buffer {
  const specific = purpose === "qr" ? process.env.QR_SIGNING_SECRET : process.env.MFA_ENCRYPTION_SECRET;
  const base = specific || process.env.SESSION_SECRET;
  if (!base || base.length < 16) throw new Error("Falta SESSION_SECRET (mínimo 16 caracteres)");
  return createHmac("sha256", base).update(`gym:${purpose}:v1`).digest();
}

export const sha256 = (value: string) => createHash("sha256").update(value).digest("hex");
export const randomToken = (bytes = 32) => randomBytes(bytes).toString("base64url");

export function safeEqual(a: string, b: string): boolean {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}

// ---- Argon2id ----
const ARGON = { memory: 19456, passes: 2, parallelism: 1, tagLength: 32 };

function derive(secret: string, salt: Buffer): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    argon2("argon2id", { message: secret, nonce: salt, ...ARGON }, (err, key) => (err ? reject(err) : resolve(key)));
  });
}

export async function hashSecret(secret: string): Promise<string> {
  const salt = randomBytes(16);
  return `argon2id$${salt.toString("base64url")}$${(await derive(secret, salt)).toString("base64url")}`;
}

export async function verifySecret(secret: string, stored: string): Promise<boolean> {
  const [, salt, hash] = stored.split("$");
  if (!salt || !hash) return false;
  return safeEqual((await derive(secret, Buffer.from(salt, "base64url"))).toString("base64url"), hash);
}

/** Hash señuelo para igualar tiempos cuando la cuenta no existe. */
export const dummyHash = hashSecret(randomToken());

const CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
export const randomCode = (length: number) =>
  Array.from({ length }, () => CODE_ALPHABET[randomInt(CODE_ALPHABET.length)]).join("");

// ---- Firma de QR ----
export function signQr(p: { planId: string; branchId: string; nonce: string; exp: number }): string {
  return createHmac("sha256", secretFor("qr")).update(JSON.stringify([p.planId, p.branchId, p.nonce, p.exp])).digest("base64url");
}

// ---- TOTP (RFC 6238) ----
const B32 = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";

export function newTotpSecret(): string {
  return Array.from({ length: 32 }, () => B32[randomInt(32)]).join("");
}

export function totpAt(secret: string, step: number): string {
  const bits = [...secret].map((c) => B32.indexOf(c).toString(2).padStart(5, "0")).join("");
  const key = Buffer.from((bits.match(/.{8}/g) ?? []).map((b) => parseInt(b, 2)));
  const counter = Buffer.alloc(8);
  counter.writeBigUInt64BE(BigInt(step));
  const mac = createHmac("sha1", key).update(counter).digest();
  const offset = mac[mac.length - 1]! & 0xf;
  return String((mac.readUInt32BE(offset) & 0x7fffffff) % 1_000_000).padStart(6, "0");
}

/** Devuelve el paso de tiempo aceptado, o null. No permite reutilizar un paso. */
export function matchTotp(secret: string, code: string, lastStep: number | null): number | null {
  const now = Math.floor(Date.now() / 30000);
  for (const step of [now - 1, now, now + 1]) {
    if ((lastStep === null || step > lastStep) && safeEqual(totpAt(secret, step), code)) return step;
  }
  return null;
}

export function encrypt(value: string): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", secretFor("mfa"), iv);
  const data = Buffer.concat([cipher.update(value, "utf8"), cipher.final()]);
  return [iv, cipher.getAuthTag(), data].map((b) => b.toString("base64url")).join(".");
}

export function decrypt(value: string): string {
  const [iv, tag, data] = value.split(".").map((v) => Buffer.from(v, "base64url"));
  const decipher = createDecipheriv("aes-256-gcm", secretFor("mfa"), iv!);
  decipher.setAuthTag(tag!);
  return Buffer.concat([decipher.update(data!), decipher.final()]).toString("utf8");
}
