import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getAuthenticatedRequestUser } from "@/lib/auth/request";
import { getBalanceSheet } from "@/lib/reports/financial-service";

export async function GET(request: NextRequest) {
  const user = await getAuthenticatedRequestUser(request);
  if (!user) return NextResponse.json({ error: "غير مصرح." }, { status: 401 });
  const companyId = request.nextUrl.searchParams.get("companyId");
  const asOfDate = request.nextUrl.searchParams.get("asOfDate") ?? new Date().toISOString();
  if (!z.string().uuid().safeParse(companyId).success) return NextResponse.json({ error: "معرّف الشركة غير صالح." }, { status: 400 });
  try {
    return NextResponse.json({ report: await getBalanceSheet({ companyId: companyId!, actorUserId: user.id, asOfDate }) });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "تعذر إنشاء الميزانية العمومية." }, { status: 400 });
  }
}
