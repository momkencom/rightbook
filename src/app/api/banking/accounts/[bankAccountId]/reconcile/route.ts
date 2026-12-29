import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getAuthenticatedRequestUser } from "@/lib/auth/request";
import { reconcileBankStatement } from "@/lib/banking/service";
const schema = z.object({ companyId: z.string().uuid(), statementDate: z.string().min(1), statementEndingBalance: z.string().min(1).max(40), bankTransactionIds: z.array(z.string().uuid()).max(2000) });
export async function POST(request: NextRequest, context: { params: Promise<{ bankAccountId: string }> }) {
 const user = await getAuthenticatedRequestUser(request);
 if (!user) return NextResponse.json({ error: "غير مصرح." }, { status: 401 });
 const { bankAccountId } = await context.params;
 if (!z.string().uuid().safeParse(bankAccountId).success) return NextResponse.json({ error: "معرّف الحساب البنكي غير صالح." }, { status: 400 });
 const payload: unknown = await request.json().catch(() => null);
 const parsed = schema.safeParse(payload);
 if (!parsed.success) return NextResponse.json({ error: "بيانات التسوية غير صالحة." }, { status: 400 });
 try { return NextResponse.json({ result: await reconcileBankStatement({ ...parsed.data, bankAccountId, actorUserId: user.id }) }); }
 catch (error) { return NextResponse.json({ error: error instanceof Error ? error.message : "تعذرت تسوية كشف الحساب." }, { status: 400 }); }
}
