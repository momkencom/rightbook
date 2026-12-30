import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { createSession, SESSION_COOKIE } from "@/lib/auth/session";
import { createInitialAdministrator, getInitialSetupStatus } from "@/lib/auth/initial-setup";
import { isSameOriginHost } from "@/lib/auth/initial-setup-policy";

const setupSchema = z.object({
  email: z.string().trim().email().max(254),
  displayName: z.string().trim().min(2).max(180),
  password: z.string().min(12).max(256),
  organizationName: z.string().trim().min(2).max(180),
  companyName: z.string().trim().min(2).max(180),
  baseCurrency: z.string().regex(/^[A-Z]{3}$/),
  fiscalYearStartMonth: z.number().int().min(1).max(12),
});

export async function GET() {
  try {
    return NextResponse.json(await getInitialSetupStatus(), {
      headers: { "Cache-Control": "no-store" },
    });
  } catch {
    return NextResponse.json({ error: "تعذر التحقق من حالة الإعداد." }, { status: 503 });
  }
}

export async function POST(request: NextRequest) {
  const origin = request.headers.get("origin");
  const forwardedHost = request.headers.get("x-forwarded-host")?.split(",")[0]?.trim();
  const requestHost = forwardedHost || request.headers.get("host") || request.nextUrl.host;

  // Compare hosts, not full origins: TLS may terminate at the reverse proxy.
  if (origin && !isSameOriginHost(origin, requestHost)) {
    return NextResponse.json({ error: "طلب غير صالح." }, { status: 403 });
  }

  const payload: unknown = await request.json().catch(() => null);
  const parsed = setupSchema.safeParse(payload);
  if (!parsed.success) {
    return NextResponse.json({ error: "يرجى مراجعة البيانات. يجب أن تتكون كلمة المرور من 12 حرفاً على الأقل." }, { status: 400 });
  }
  try {
    const created = await createInitialAdministrator(parsed.data);
    const session = await createSession(created.userId);
    const response = NextResponse.json({ success: true });
    response.cookies.set(SESSION_COOKIE, session.token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      expires: session.expiresAt,
    });
    return response;
  } catch (error) {
    const message = error instanceof Error ? error.message : "";
    const unavailable = message.includes("already exists") || message.includes("unavailable");
    return NextResponse.json({
      error: unavailable ? "تم إنشاء حساب المسؤول بالفعل، والإعداد الأولي مغلق." : "تعذر إنشاء حساب المسؤول. تحقق من البيانات وحاول مرة أخرى.",
    }, { status: unavailable ? 403 : 409 });
  }
}
