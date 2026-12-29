import { randomBytes, scrypt as scryptCallback, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";

const scrypt = promisify(scryptCallback);

export async function hashPassword(password: string): Promise<string> {
  if (password.length < 12 || password.length > 256) throw new Error("Password must contain between 12 and 256 characters.");
  const salt = randomBytes(16).toString("hex");
  const derived = await scrypt(password, salt, 64, {
    N: 32_768, r: 8, p: 1, maxmem: 64 * 1024 * 1024,
  }) as Buffer;
  return ["scrypt", "32768", "8", "1", salt, derived.toString("hex")].join("$");
}

export async function verifyPassword(password: string, storedHash: string): Promise<boolean> {
  const [algorithm, n, r, p, salt, expectedHex, extra] = storedHash.split("$");
  if (algorithm !== "scrypt" || n !== "32768" || r !== "8" || p !== "1" || !salt || !expectedHex || extra) return false;
  const expected = Buffer.from(expectedHex, "hex");
  if (expected.length !== 64) return false;
  const actual = await scrypt(password, salt, expected.length, {
    N: 32_768, r: 8, p: 1, maxmem: 64 * 1024 * 1024,
  }) as Buffer;
  return timingSafeEqual(actual, expected);
}
