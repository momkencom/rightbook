import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getAuthenticatedRequestUser } from "@/lib/auth/request";
import { getProfitAndLoss } from "@/lib/reports/financial-service";

export async function GET(request: NextRequest) {
  const user = await getAuthenticatedRequestUser(request);
  if (!user) return NextResponse.json({ error: "غير مصرح." }, { status: 401 });
  const params = request.nextUrl.searchParams;
  const companyId = params.get("companyId");
  const startDate = params.get("startDate");
  const endDate = params.get("endDate");
  if (!z.string().uuid().safeParse(companyId).success || !startDate || !endDate) {
    return NextResponse.json({ error: "الشركة وتاريخا بداية ونهاية الفترة مطلوبة." }, { status: 400 });
  }
  try {
    return NextResponse.json({ report: await getProfitAndLoss({ companyId: companyId!, actorUserId: user.id, startDate, endDate }) });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "تعذر إنشاء تقرير الأرباح والخسائر." }, { status: 400 });
  }
}
