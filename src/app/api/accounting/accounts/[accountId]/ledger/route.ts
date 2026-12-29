import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getAuthenticatedRequestUser } from "@/lib/auth/request";
import { getAccountLedger } from "@/lib/accounting/ledger-service";

export async function GET(request: NextRequest, context: { params: Promise<{ accountId: string }> }) {
  const user = await getAuthenticatedRequestUser(request);
  if (!user) return NextResponse.json({ error: "غير مصرح." }, { status: 401 });
  const { accountId } = await context.params;
  const params = request.nextUrl.searchParams;
  const companyId = params.get("companyId");
  const endDate = params.get("endDate") ?? new Date().toISOString();
  const startDate = params.get("startDate") ?? undefined;
  if (!z.string().uuid().safeParse(accountId).success || !z.string().uuid().safeParse(companyId).success) {
    return NextResponse.json({ error: "معرّف الحساب أو الشركة غير صالح." }, { status: 400 });
  }
  try {
    const report = await getAccountLedger({ companyId: companyId!, actorUserId: user.id, accountId, startDate, endDate });
    return NextResponse.json({ report });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "تعذر جلب دفتر الأستاذ للحساب." }, { status: 400 });
  }
}
