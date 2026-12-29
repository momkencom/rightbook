import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getAuthenticatedRequestUser } from "@/lib/auth/request";
import { postSalesInvoice } from "@/lib/sales/posting";

const schema = z.object({ companyId: z.string().uuid(), receivableAccountId: z.string().uuid() });

export async function POST(request: NextRequest, context: { params: Promise<{ invoiceId: string }> }) {
  const user = await getAuthenticatedRequestUser(request);
  if (!user) return NextResponse.json({ error: "غير مصرح." }, { status: 401 });
  const { invoiceId } = await context.params;
  if (!z.string().uuid().safeParse(invoiceId).success) return NextResponse.json({ error: "معرّف الفاتورة غير صالح." }, { status: 400 });
  const payload: unknown = await request.json().catch(() => null);
  const parsed = schema.safeParse(payload);
  if (!parsed.success) return NextResponse.json({ error: "بيانات الترحيل غير صالحة." }, { status: 400 });
  try {
    const result = await postSalesInvoice({ ...parsed.data, invoiceId, actorUserId: user.id });
    return NextResponse.json({ result });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "تعذر ترحيل الفاتورة." }, { status: 400 });
  }
}
