// Hashing for the optional 4-digit Patient-mode PIN.
// We never store the PIN itself, only "salt:hash" made with scrypt (a deliberately slow hash).
import "server-only";

import { randomBytes, scryptSync, timingSafeEqual } from "node:crypto";

export function isValidPin(pin: string): boolean {
  return /^\d{4}$/.test(pin);
}

export function hashPin(pin: string): string {
  const salt = randomBytes(16).toString("hex");
  const hash = scryptSync(pin, salt, 32).toString("hex");
  return `${salt}:${hash}`;
}

export function verifyPin(pin: string, stored: string): boolean {
  const [salt, hash] = stored.split(":");
  if (!salt || !hash) return false;
  const attempt = scryptSync(pin, salt, 32);
  // timingSafeEqual compares in constant time, so response timing can't leak the hash.
  return timingSafeEqual(attempt, Buffer.from(hash, "hex"));
}
