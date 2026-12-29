import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getAuthenticatedRequestUser } from "@/lib/auth/request";
import { getAuditLog } from "@/lib/audit/service";

export async function GET(request: NextRequest) {
  const user = await getAuthenticatedRequestUser(request);
  if (!user) return NextResponse.json({ error: "غير مصرح." }, { status: 401 });
  const params = request.nextUrl.searchParams;
  const companyId = params.get("companyId");
  const limit = Number(params.get("limit") ?? "50");
  const offset = Number(params.get("offset") ?? "0");
  const entityType = params.get("entityType") ?? undefined;
  if (!z.string().uuid().safeParse(companyId).success || !Number.isInteger(limit) || !Number.isInteger(offset) || offset < 0) {
    return NextResponse.json({ error: "معايير سجل التدقيق غير صالحة." }, { status: 400 });
  }
  try {
    return NextResponse.json({ auditLog: await getAuditLog({ companyId: companyId!, actorUserId: user.id, entityType, limit, offset }) });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "تعذر جلب سجل التدقيق." }, { status: 400 });
  }
}
