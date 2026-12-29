import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getAuthenticatedRequestUser } from "@/lib/auth/request";
import { createPurchaseBillDraft } from "@/lib/sales/service";
import { listPurchaseBills } from "@/lib/sales/query-service";

const lineSchema = z.object({
  description: z.string().trim().min(1).max(240),
  quantity: z.string().min(1).max(40),
  unitPrice: z.string().min(1).max(40),
  itemId: z.string().uuid().optional(),
  taxCodeId: z.string().uuid().optional(),
});

const schema = z.object({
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

export async function POST(request: NextRequest) {
  const user = await getAuthenticatedRequestUser(request);
  if (!user) return NextResponse.json({ error: "غير مصرح." }, { status: 401 });
  const payload: unknown = await request.json().catch(() => null);
  const parsed = schema.safeParse(payload);
  if (!parsed.success) return NextResponse.json({ error: "بيانات فاتورة المشتريات غير صالحة.", issues: parsed.error.issues }, { status: 400 });
  try {
    const bill = await createPurchaseBillDraft({ ...parsed.data, actorUserId: user.id });
    return NextResponse.json({ bill }, { status: 201 });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "تعذر إنشاء فاتورة المشتريات." }, { status: 400 });
  }
}

export async function GET(request: NextRequest) {
  const user = await getAuthenticatedRequestUser(request);
  if (!user) return NextResponse.json({ error: "غير مصرح." }, { status: 401 });
  const params = request.nextUrl.searchParams;
  const companyId = params.get("companyId");
  const status = params.get("status") ?? undefined;
  const limit = Number(params.get("limit") ?? "50");
  const offset = Number(params.get("offset") ?? "0");
  if (!z.string().uuid().safeParse(companyId).success || !Number.isInteger(limit) || !Number.isInteger(offset) || offset < 0) {
    return NextResponse.json({ error: "معايير قائمة المشتريات غير صالحة." }, { status: 400 });
  }
  try {
    return NextResponse.json({ bills: await listPurchaseBills({ companyId: companyId!, actorUserId: user.id, status, limit, offset }) });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "تعذر جلب فواتير المشتريات." }, { status: 400 });
  }
}
