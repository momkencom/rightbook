import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getAuthenticatedRequestUser } from "@/lib/auth/request";
import { getReceivablesAging } from "@/lib/reports/service";

export async function GET(request: NextRequest) {
  const user = await getAuthenticatedRequestUser(request);
  if (!user) return NextResponse.json({ error: "غير مصرح." }, { status: 401 });
  const params = request.nextUrl.searchParams;
  const companyId = params.get("companyId");
  const asOfDate = params.get("asOfDate") ?? new Date().toISOString();
  if (!z.string().uuid().safeParse(companyId).success) return NextResponse.json({ error: "معرّف الشركة غير صالح." }, { status: 400 });
  try {
    const report = await getReceivablesAging({ companyId: companyId!, actorUserId: user.id, asOfDate });
    return NextResponse.json({ report });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "تعذر إنشاء تقرير أعمار الذمم المدينة." }, { status: 400 });
  }
}
