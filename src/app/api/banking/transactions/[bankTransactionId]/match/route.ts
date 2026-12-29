import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getAuthenticatedRequestUser } from "@/lib/auth/request";
import { matchBankTransaction } from "@/lib/banking/service";
const schema = z.object({ companyId: z.string().uuid(), journalEntryId: z.string().uuid() });
export async function POST(request: NextRequest, context: { params: Promise<{ bankTransactionId: string }> }) {
 const user = await getAuthenticatedRequestUser(request);
 if (!user) return NextResponse.json({ error: "غير مصرح." }, { status: 401 });
 const { bankTransactionId } = await context.params;
 if (!z.string().uuid().safeParse(bankTransactionId).success) return NextResponse.json({ error: "معرّف الحركة البنكية غير صالح." }, { status: 400 });
 const payload: unknown = await request.json().catch(() => null);
 const parsed = schema.safeParse(payload);
 if (!parsed.success) return NextResponse.json({ error: "بيانات المطابقة غير صالحة." }, { status: 400 });
 try { return NextResponse.json({ result: await matchBankTransaction({ ...parsed.data, bankTransactionId, actorUserId: user.id }) }); }
 catch (error) { return NextResponse.json({ error: error instanceof Error ? error.message : "تعذرت مطابقة الحركة البنكية." }, { status: 400 }); }
}
