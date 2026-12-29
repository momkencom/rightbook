import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getAuthenticatedRequestUser } from "@/lib/auth/request";
import { getSalesInvoiceDetails } from "@/lib/sales/query-service";

export async function GET(request: NextRequest, context: { params: Promise<{ invoiceId: string }> }) {
  const user = await getAuthenticatedRequestUser(request);
  if (!user) return NextResponse.json({ error: "غير مصرح." }, { status: 401 });
  const { invoiceId } = await context.params;
  const companyId = request.nextUrl.searchParams.get("companyId");
  if (!z.string().uuid().safeParse(invoiceId).success || !z.string().uuid().safeParse(companyId).success) {
    return NextResponse.json({ error: "معرّف الفاتورة أو الشركة غير صالح." }, { status: 400 });
  }
  try {
    return NextResponse.json({ data: await getSalesInvoiceDetails({ companyId: companyId!, actorUserId: user.id, invoiceId }) });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "تعذر جلب تفاصيل الفاتورة." }, { status: 400 });
  }
}
