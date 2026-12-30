import { createHash, randomBytes } from "node:crypto";
import { and, eq, gt, isNull } from "drizzle-orm";
import { cookies } from "next/headers";
import { db } from "@/db";
import { authLoginAttempts, sessions, users } from "@/db/schema";

const SESSION_COOKIE = "rightbook_session";
const SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000;
const LOGIN_WINDOW_MS = 15 * 60 * 1000;
const LOGIN_LOCK_MS = 15 * 60 * 1000;
const MAX_LOGIN_ATTEMPTS = 5;

function hashToken(value: string): string {
  return createHash("sha256").update(value).digest("hex");
}

function loginIdentifier(email: string): string {
  return hashToken(email.trim().toLowerCase());
}

export async function checkLoginThrottle(email: string): Promise<{ blocked: boolean; retryAfterSeconds: number }> {
  const identifierHash = loginIdentifier(email);
  const now = new Date();
  return db.transaction(async (tx) => {
    await tx.insert(authLoginAttempts).values({ identifierHash, windowStartedAt: now }).onConflictDoNothing();
    const [row] = await tx.select().from(authLoginAttempts)
      .where(eq(authLoginAttempts.identifierHash, identifierHash)).for("update");
    if (!row) throw new Error("Login throttle state could not be initialized.");
    if (row.lockedUntil && row.lockedUntil > now) {
      return { blocked: true, retryAfterSeconds: Math.ceil((row.lockedUntil.getTime() - now.getTime()) / 1000) };
    }
    if (now.getTime() - row.windowStartedAt.getTime() >= LOGIN_WINDOW_MS) {
      await tx.update(authLoginAttempts).set({
        attempts: 0, windowStartedAt: now, lockedUntil: null, updatedAt: now,
      }).where(eq(authLoginAttempts.id, row.id));
    }
    return { blocked: false, retryAfterSeconds: 0 };
  });
}

export async function recordFailedLogin(email: string): Promise<{ locked: boolean }> {
  const identifierHash = loginIdentifier(email);
  const now = new Date();
  return db.transaction(async (tx) => {
    await tx.insert(authLoginAttempts).values({ identifierHash, windowStartedAt: now }).onConflictDoNothing();
    const [row] = await tx.select().from(authLoginAttempts)
      .where(eq(authLoginAttempts.identifierHash, identifierHash)).for("update");
    if (!row) throw new Error("Login throttle state could not be initialized.");
    const expired = now.getTime() - row.windowStartedAt.getTime() >= LOGIN_WINDOW_MS;
    const attempts = (expired ? 0 : row.attempts) + 1;
    const locked = attempts >= MAX_LOGIN_ATTEMPTS;
    await tx.update(authLoginAttempts).set({
      attempts, windowStartedAt: expired ? now : row.windowStartedAt,
      lockedUntil: locked ? new Date(now.getTime() + LOGIN_LOCK_MS) : null,
      updatedAt: now,
    }).where(eq(authLoginAttempts.id, row.id));
    return { locked };
  });
}

export async function clearLoginThrottle(email: string) {
  const identifierHash = loginIdentifier(email);
  await db.delete(authLoginAttempts).where(eq(authLoginAttempts.identifierHash, identifierHash));
}

export async function createSession(userId: string) {
  const token = randomBytes(32).toString("base64url");
  const expiresAt = new Date(Date.now() + SESSION_TTL_MS);
  await db.insert(sessions).values({ userId, tokenHash: hashToken(token), expiresAt });
  return { token, expiresAt };
}

export async function getSessionUser(token: string) {
  const [result] = await db.select({
    id: users.id, email: users.email, displayName: users.displayName,
  }).from(sessions).innerJoin(users, eq(users.id, sessions.userId)).where(and(
    eq(sessions.tokenHash, hashToken(token)),
    isNull(sessions.revokedAt),
    gt(sessions.expiresAt, new Date()),
  )).limit(1);
  return result ?? null;
}

export async function revokeSession(token: string) {
  await db.update(sessions).set({ revokedAt: new Date() })
    .where(and(eq(sessions.tokenHash, hashToken(token)), isNull(sessions.revokedAt)));
}

export async function getCurrentUser() {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE)?.value;
  if (!token) return null;
  try {
    return await getSessionUser(token);
  } catch {
    return null;
  }
}

export { SESSION_COOKIE, SESSION_TTL_MS };
