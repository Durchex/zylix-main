import "server-only";
import crypto from "crypto";
import bcrypt from "bcryptjs";

const SALT_ROUNDS = 12;

export function hashPassword(plain: string): Promise<string> {
  return bcrypt.hash(plain, SALT_ROUNDS);
}

export function verifyPassword(plain: string, hash: string): Promise<boolean> {
  return bcrypt.compare(plain, hash);
}

/**
 * Generates a bearer token for email-verification / password-reset links.
 * Only the SHA-256 hash is ever persisted — a raw DB leak can't be used to
 * impersonate a reset/verification link, same principle as password hashing.
 */
export function generateBearerToken(): { token: string; hash: string } {
  const token = crypto.randomBytes(32).toString("hex");
  return { token, hash: hashToken(token) };
}

export function hashToken(token: string): string {
  return crypto.createHash("sha256").update(token).digest("hex");
}

/**
 * Reversible encryption for third-party credentials an admin pastes into the
 * dashboard (e.g. the Resend API key), so they aren't stored as plain text in
 * the database. AES-256-GCM, keyed from the app's own JWT secret — rotating
 * that secret means the key has to be entered again.
 */
function secretKey(): Buffer {
  const base = process.env.JWT_REFRESH_SECRET ?? process.env.JWT_ACCESS_SECRET ?? "";
  return crypto.createHash("sha256").update(`zylix-settings:${base}`).digest();
}

export function encryptSecret(plain: string): string {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", secretKey(), iv);
  const enc = Buffer.concat([cipher.update(plain, "utf8"), cipher.final()]);
  return [iv, cipher.getAuthTag(), enc].map((b) => b.toString("base64")).join(".");
}

export function decryptSecret(payload: string): string | null {
  try {
    const [iv, tag, enc] = payload.split(".").map((p) => Buffer.from(p, "base64"));
    const decipher = crypto.createDecipheriv("aes-256-gcm", secretKey(), iv);
    decipher.setAuthTag(tag);
    return Buffer.concat([decipher.update(enc), decipher.final()]).toString("utf8");
  } catch {
    return null;
  }
}

/** Signs an email address for unsubscribe links, so they can't be forged for other addresses. */
export function signEmail(email: string): string {
  return crypto.createHmac("sha256", secretKey()).update(email.trim().toLowerCase()).digest("hex").slice(0, 32);
}
