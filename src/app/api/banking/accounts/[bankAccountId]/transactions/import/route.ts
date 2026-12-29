import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getAuthenticatedRequestUser } from "@/lib/auth/request";
import { importBankTransactions, listBankTransactions } from "@/lib/banking/service";
const schema = z.object({ companyId: z.string().uuid(), transactions: z.array(z.object({ externalId: z.string().trim().min(1).max(120), transactionDate: z.string().min(1), description: z.string().trim().min(1).max(240), reference: z.string().max(120).optional(), direction: z.enum(["in", "out"]), amount: z.string().min(1).max(40) })).min(1).max(1000) });
export async function POST(request: NextRequest, context: { params: Promise<{ bankAccountId: string }> }) {
 const user = await getAuthenticatedRequestUser(request);
 if (!user) return NextResponse.json({ error: "غير مصرح." }, { status: 401 });
 const { bankAccountId } = await context.params;
 if (!z.string().uuid().safeParse(bankAccountId).success) return NextResponse.json({ error: "معرّف الحساب البنكي غير صالح." }, { status: 400 });
 const payload: unknown = await request.json().catch(() => null);
 const parsed = schema.safeParse(payload);
 if (!parsed.success) return NextResponse.json({ error: "بيانات كشف الحساب غير صالحة." }, { status: 400 });
 try { return NextResponse.json({ result: await importBankTransactions({ ...parsed.data, bankAccountId, actorUserId: user.id }) }, { status: 201 }); }
 catch (error) { return NextResponse.json({ error: error instanceof Error ? error.message : "تعذر استيراد الحركات البنكية." }, { status: 400 }); }
}

