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

export async function GET(request: NextRequest, context: { params: Promise<{ bankAccountId: string }> }) {
  const user = await getAuthenticatedRequestUser(request);
  if (!user) return NextResponse.json({ error: "غير مصرح." }, { status: 401 });
  const { bankAccountId } = await context.params;
  const params = request.nextUrl.searchParams;
  const companyId = params.get("companyId");
  const limit = Number(params.get("limit") ?? "100");
  const offset = Number(params.get("offset") ?? "0");
  if (!z.string().uuid().safeParse(bankAccountId).success || !z.string().uuid().safeParse(companyId).success ||
      !Number.isInteger(limit) || !Number.isInteger(offset) || offset < 0) {
    return NextResponse.json({ error: "معايير عرض الحركات البنكية غير صالحة." }, { status: 400 });
  }
  try {
    const result = await listBankTransactions({ companyId: companyId!, actorUserId: user.id, bankAccountId, limit, offset });
    return NextResponse.json({ transactions: result });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "تعذر جلب الحركات البنكية." }, { status: 400 });
  }
}
