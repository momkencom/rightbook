import { eq } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/db";
import { users } from "@/db/schema";
import {
  checkLoginThrottle, clearLoginThrottle, createSession, recordFailedLogin, SESSION_COOKIE,
} from "@/lib/auth/session";
import { verifyPassword } from "@/lib/auth/password";

const loginSchema = z.object({
  email: z.string().trim().email().max(254),
  password: z.string().min(1).max(256),
});

export async function POST(request: NextRequest) {
  const payload: unknown = await request.json().catch(() => null);
  const parsed = loginSchema.safeParse(payload);
  if (!parsed.success) return NextResponse.json({ error: "بيانات تسجيل الدخول غير صالحة." }, { status: 400 });
  const email = parsed.data.email.toLowerCase();
  try {
    const throttle = await checkLoginThrottle(email);
    if (throttle.blocked) {
      return NextResponse.json({ error: "تم إيقاف محاولات الدخول مؤقتاً. حاول لاحقاً." }, {
        status: 429, headers: { "Retry-After": String(throttle.retryAfterSeconds) },
      });
    }
    const [user] = await db.select({
      id: users.id, email: users.email, displayName: users.displayName, passwordHash: users.passwordHash,
    }).from(users).where(eq(users.email, email)).limit(1);
    const valid = Boolean(user?.passwordHash && await verifyPassword(parsed.data.password, user.passwordHash));
    if (!user || !valid) {
      const failed = await recordFailedLogin(email);
      return NextResponse.json({ error: failed.locked
        ? "تم إيقاف محاولات الدخول مؤقتاً. حاول بعد 15 دقيقة."
        : "البريد الإلكتروني أو كلمة المرور غير صحيحة." }, { status: failed.locked ? 429 : 401 });
    }
    await clearLoginThrottle(email);
    const session = await createSession(user.id);
    const response = NextResponse.json({
      user: { id: user.id, email: user.email, displayName: user.displayName },
    });
    response.cookies.set(SESSION_COOKIE, session.token, {
      httpOnly: true, secure: process.env.NODE_ENV === "production",
      sameSite: "lax", path: "/", expires: session.expiresAt,
    });
    return response;
  } catch {
    return NextResponse.json({ error: "تعذر الاتصال بقاعدة البيانات. يرجى التحقق من إعدادات الخادم." }, { status: 503 });
  }
}
