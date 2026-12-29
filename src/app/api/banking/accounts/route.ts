import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getAuthenticatedRequestUser } from "@/lib/auth/request";
import { createBankAccount } from "@/lib/banking/service";
const schema = z.object({ companyId: z.string().uuid(), ledgerAccountId: z.string().uuid(), name: z.string().trim().min(1).max(180), bankName: z.string().max(180).optional(), accountNumberLast4: z.string().regex(/^\d{4}$/).optional(), currency: z.string().regex(/^[A-Za-z]{3}$/), openingBalance: z.string().max(40).optional() });
export async function POST(request: NextRequest) {
 const user = await getAuthenticatedRequestUser(request);
 if (!user) return NextResponse.json({ error: "غير مصرح." }, { status: 401 });
 const payload: unknown = await request.json().catch(() => null);
 const parsed = schema.safeParse(payload);
 if (!parsed.success) return NextResponse.json({ error: "بيانات الحساب البنكي غير صالحة." }, { status: 400 });
 try { return NextResponse.json({ bankAccount: await createBankAccount({ ...parsed.data, actorUserId: user.id }) }, { status: 201 }); }
 catch (error) { return NextResponse.json({ error: error instanceof Error ? error.message : "تعذر إنشاء الحساب البنكي." }, { status: 400 }); }
}
