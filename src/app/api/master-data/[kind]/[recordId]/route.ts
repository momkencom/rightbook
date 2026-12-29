import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getAuthenticatedRequestUser } from "@/lib/auth/request";
import { setCustomerActive, setVendorActive, setItemActive, setTaxCodeActive } from "@/lib/master-data/service";

const schema = z.object({ companyId: z.string().uuid(), active: z.boolean() });

export async function PATCH(request: NextRequest, context: { params: Promise<{ kind: string; recordId: string }> }) {
  const user = await getAuthenticatedRequestUser(request);
  if (!user) return NextResponse.json({ error: "غير مصرح." }, { status: 401 });
  const { kind, recordId } = await context.params;
  if (!z.string().uuid().safeParse(recordId).success) return NextResponse.json({ error: "معرّف السجل غير صالح." }, { status: 400 });
  const payload: unknown = await request.json().catch(() => null);
  const parsed = schema.safeParse(payload);
  if (!parsed.success) return NextResponse.json({ error: "بيانات الأرشفة غير صالحة." }, { status: 400 });
  try {
    const input = { ...parsed.data, recordId, actorUserId: user.id };
    if (kind === "customers") return NextResponse.json({ data: await setCustomerActive(input) });
    if (kind === "vendors") return NextResponse.json({ data: await setVendorActive(input) });
    if (kind === "items") return NextResponse.json({ data: await setItemActive(input) });
    if (kind === "tax-codes") return NextResponse.json({ data: await setTaxCodeActive(input) });
    return NextResponse.json({ error: "نوع البيانات غير مدعوم." }, { status: 404 });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "تعذر تحديث حالة السجل." }, { status: 400 });
  }
}
