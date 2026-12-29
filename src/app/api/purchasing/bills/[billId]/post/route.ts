import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getAuthenticatedRequestUser } from "@/lib/auth/request";
import { postPurchaseBill } from "@/lib/sales/posting";

const schema = z.object({ companyId: z.string().uuid(), payableAccountId: z.string().uuid() });

export async function POST(request: NextRequest, context: { params: Promise<{ billId: string }> }) {
  const user = await getAuthenticatedRequestUser(request);
  if (!user) return NextResponse.json({ error: "غير مصرح." }, { status: 401 });
  const { billId } = await context.params;
  if (!z.string().uuid().safeParse(billId).success) return NextResponse.json({ error: "معرّف فاتورة المشتريات غير صالح." }, { status: 400 });
  const payload: unknown = await request.json().catch(() => null);
  const parsed = schema.safeParse(payload);
  if (!parsed.success) return NextResponse.json({ error: "بيانات الترحيل غير صالحة." }, { status: 400 });
  try {
    const result = await postPurchaseBill({ ...parsed.data, billId, actorUserId: user.id });
    return NextResponse.json({ result });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "تعذر ترحيل فاتورة المشتريات." }, { status: 400 });
  }
}
