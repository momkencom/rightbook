import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getAuthenticatedRequestUser } from "@/lib/auth/request";
import { getSalesInvoiceDetails } from "@/lib/sales/query-service";
import { updateSalesInvoiceDraft } from "@/lib/sales/service";

const lineSchema = z.object({
  description: z.string().trim().min(1).max(240),
  quantity: z.string().min(1).max(40),
  unitPrice: z.string().min(1).max(40),
  itemId: z.string().uuid().optional(),
  taxCodeId: z.string().uuid().optional(),
});
const updateSchema = z.object({
  companyId: z.string().uuid(),
  customerId: z.string().uuid(),
  documentNumber: z.string().trim().min(1).max(40),
  issueDate: z.string().min(1),
  dueDate: z.string().min(1),
  currency: z.string().regex(/^[A-Za-z]{3}$/),
  memo: z.string().max(2000).optional(),
  lines: z.array(lineSchema).min(1).max(500),
});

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

export async function PATCH(request: NextRequest, context: { params: Promise<{ invoiceId: string }> }) {
  const user = await getAuthenticatedRequestUser(request);
  if (!user) return NextResponse.json({ error: "غير مصرح." }, { status: 401 });
  const { invoiceId } = await context.params;
  if (!z.string().uuid().safeParse(invoiceId).success) return NextResponse.json({ error: "معرّف الفاتورة غير صالح." }, { status: 400 });
  const payload: unknown = await request.json().catch(() => null);
  const parsed = updateSchema.safeParse(payload);
  if (!parsed.success) return NextResponse.json({ error: "بيانات تعديل الفاتورة غير صالحة.", issues: parsed.error.issues }, { status: 400 });
  try {
    const invoice = await updateSalesInvoiceDraft({ ...parsed.data, invoiceId, actorUserId: user.id });
    return NextResponse.json({ invoice });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "تعذر تعديل الفاتورة." }, { status: 400 });
  }
}
