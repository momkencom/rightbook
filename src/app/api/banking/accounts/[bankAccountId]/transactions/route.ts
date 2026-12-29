import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getAuthenticatedRequestUser } from "@/lib/auth/request";
import { listBankTransactions } from "@/lib/banking/service";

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
