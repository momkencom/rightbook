import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getAuthenticatedRequestUser } from "@/lib/auth/request";
import { postCustomerPayment } from "@/lib/sales/payment-service";

const schema = z.object({ companyId: z.string().uuid(), cashAccountId: z.string().uuid(), receivableAccountId: z.string().uuid() });

export async function POST(request: NextRequest, context: { params: Promise<{ paymentId: string }> }) {
  const user = await getAuthenticatedRequestUser(request);
  if (!user) return NextResponse.json({ error: "غير مصرح." }, { status: 401 });
  const { paymentId } = await context.params;
  if (!z.string().uuid().safeParse(paymentId).success) return NextResponse.json({ error: "معرّف الدفعة غير صالح." }, { status: 400 });
  const payload: unknown = await request.json().catch(() => null);
  const parsed = schema.safeParse(payload);
  if (!parsed.success) return NextResponse.json({ error: "بيانات الترحيل غير صالحة." }, { status: 400 });
  try {
    const result = await postCustomerPayment({ ...parsed.data, paymentId, actorUserId: user.id });
    return NextResponse.json({ result });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "تعذر ترحيل سند القبض." }, { status: 400 });
  }
}
