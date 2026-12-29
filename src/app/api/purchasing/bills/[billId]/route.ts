import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getAuthenticatedRequestUser } from "@/lib/auth/request";
import { getPurchaseBillDetails } from "@/lib/sales/query-service";

export async function GET(request: NextRequest, context: { params: Promise<{ billId: string }> }) {
  const user = await getAuthenticatedRequestUser(request);
  if (!user) return NextResponse.json({ error: "غير مصرح." }, { status: 401 });
  const { billId } = await context.params;
  const companyId = request.nextUrl.searchParams.get("companyId");
  if (!z.string().uuid().safeParse(billId).success || !z.string().uuid().safeParse(companyId).success) {
    return NextResponse.json({ error: "معرّف فاتورة المشتريات أو الشركة غير صالح." }, { status: 400 });
  }
  try {
    return NextResponse.json({ data: await getPurchaseBillDetails({ companyId: companyId!, actorUserId: user.id, billId }) });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "تعذر جلب تفاصيل فاتورة المشتريات." }, { status: 400 });
  }
}
