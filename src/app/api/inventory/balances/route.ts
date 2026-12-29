import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getAuthenticatedRequestUser } from "@/lib/auth/request";
import { getInventoryBalances } from "@/lib/inventory/service";

export async function GET(request: NextRequest) {
  const user = await getAuthenticatedRequestUser(request);
  if (!user) return NextResponse.json({ error: "غير مصرح." }, { status: 401 });
  const params = request.nextUrl.searchParams;
  const companyId = params.get("companyId");
  const warehouseId = params.get("warehouseId") ?? undefined;
  if (!z.string().uuid().safeParse(companyId).success || (warehouseId && !z.string().uuid().safeParse(warehouseId).success)) {
    return NextResponse.json({ error: "معرّف الشركة أو المستودع غير صالح." }, { status: 400 });
  }
  try {
    const balances = await getInventoryBalances({ companyId: companyId!, actorUserId: user.id, warehouseId });
    return NextResponse.json({ balances });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "تعذر جلب أرصدة المخزون." }, { status: 400 });
  }
}
