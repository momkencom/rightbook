import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getAuthenticatedRequestUser } from "@/lib/auth/request";
import { createCustomerPaymentDraft } from "@/lib/sales/payment-service";

const schema = z.object({
  companyId: z.string().uuid(), customerId: z.string().uuid(),
  paymentNumber: z.string().trim().min(1).max(40), paymentDate: z.string().min(1),
  currency: z.string().regex(/^[A-Za-z]{3}$/), amount: z.string().min(1).max(40),
  method: z.string().trim().min(1).max(24), reference: z.string().max(120).optional(),
  allocations: z.array(z.object({ documentId: z.string().uuid(), amount: z.string().min(1).max(40) })).min(1).max(200),
});

export async function POST(request: NextRequest) {
  const user = await getAuthenticatedRequestUser(request);
  if (!user) return NextResponse.json({ error: "غير مصرح." }, { status: 401 });
  const payload: unknown = await request.json().catch(() => null);
  const parsed = schema.safeParse(payload);
  if (!parsed.success) return NextResponse.json({ error: "بيانات سند القبض غير صالحة.", issues: parsed.error.issues }, { status: 400 });
  try {
    const payment = await createCustomerPaymentDraft({ ...parsed.data, actorUserId: user.id });
    return NextResponse.json({ payment }, { status: 201 });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "تعذر إنشاء سند القبض." }, { status: 400 });
  }
}
