import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getAuthenticatedRequestUser } from "@/lib/auth/request";
import { getPurchaseBillDetails } from "@/lib/sales/query-service";
import { updatePurchaseBillDraft } from "@/lib/sales/service";

const lineSchema = z.object({
  description: z.string().trim().min(1).max(240),
  quantity: z.string().min(1).max(40),
  unitPrice: z.string().min(1).max(40),
  itemId: z.string().uuid().optional(),
  taxCodeId: z.string().uuid().optional(),
});
const updateSchema = z.object({
  companyId: z.string().uuid(),
  vendorId: z.string().uuid(),
  documentNumber: z.string().trim().min(1).max(40),
  vendorReference: z.string().max(80).optional(),
  issueDate: z.string().min(1),
  dueDate: z.string().min(1),
  currency: z.string().regex(/^[A-Za-z]{3}$/),
  memo: z.string().max(2000).optional(),
  lines: z.array(lineSchema).min(1).max(500),
});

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

export async function PATCH(request: NextRequest, context: { params: Promise<{ billId: string }> }) {
  const user = await getAuthenticatedRequestUser(request);
  if (!user) return NextResponse.json({ error: "غير مصرح." }, { status: 401 });
  const { billId } = await context.params;
  if (!z.string().uuid().safeParse(billId).success) return NextResponse.json({ error: "معرّف فاتورة المشتريات غير صالح." }, { status: 400 });
  const payload: unknown = await request.json().catch(() => null);
  const parsed = updateSchema.safeParse(payload);
  if (!parsed.success) return NextResponse.json({ error: "بيانات تعديل فاتورة المشتريات غير صالحة.", issues: parsed.error.issues }, { status: 400 });
  try {
    const bill = await updatePurchaseBillDraft({ ...parsed.data, billId, actorUserId: user.id });
    return NextResponse.json({ bill });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "تعذر تعديل فاتورة المشتريات." }, { status: 400 });
  }
}
