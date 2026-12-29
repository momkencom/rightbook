import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getAuthenticatedRequestUser } from "@/lib/auth/request";
import { createSalesInvoiceDraft } from "@/lib/sales/service";

const lineSchema = z.object({
  description: z.string().trim().min(1).max(240),
  quantity: z.string().min(1).max(40),
  unitPrice: z.string().min(1).max(40),
  itemId: z.string().uuid().optional(),
  taxCodeId: z.string().uuid().optional(),
});

const schema = z.object({
  companyId: z.string().uuid(),
  customerId: z.string().uuid(),
  documentNumber: z.string().trim().min(1).max(40),
  issueDate: z.string().min(1),
  dueDate: z.string().min(1),
  currency: z.string().regex(/^[A-Za-z]{3}$/),
  memo: z.string().max(2000).optional(),
  lines: z.array(lineSchema).min(1).max(500),
});

export async function POST(request: NextRequest) {
  const user = await getAuthenticatedRequestUser(request);
  if (!user) return NextResponse.json({ error: "غير مصرح." }, { status: 401 });
  const payload: unknown = await request.json().catch(() => null);
  const parsed = schema.safeParse(payload);
  if (!parsed.success) return NextResponse.json({ error: "بيانات الفاتورة غير صالحة.", issues: parsed.error.issues }, { status: 400 });
  try {
    const invoice = await createSalesInvoiceDraft({ ...parsed.data, actorUserId: user.id });
    return NextResponse.json({ invoice }, { status: 201 });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "تعذر إنشاء الفاتورة." }, { status: 400 });
  }
}
