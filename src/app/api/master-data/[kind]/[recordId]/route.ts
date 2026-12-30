import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getAuthenticatedRequestUser } from "@/lib/auth/request";
import { validateEditableFields } from "@/lib/master-data/edit-policy";
import {
  setCustomerActive, setVendorActive, setItemActive, setTaxCodeActive,
  updateCustomer, updateVendor, updateItem, updateTaxCode,
} from "@/lib/master-data/service";

const archiveSchema = z.object({ companyId: z.string().uuid(), active: z.boolean() }).strict();
const nullableText = (max: number) => z.string().trim().max(max).nullable().optional();
const contactChanges = z.object({
  displayName: z.string().trim().min(1).max(180).optional(),
  email: z.string().email().max(254).nullable().optional(),
  phone: nullableText(40),
  taxNumber: nullableText(80),
}).strict().refine((value) => Object.keys(value).length > 0);
const itemChanges = z.object({
  name: z.string().trim().min(1).max(180).optional(),
  description: z.string().max(4000).nullable().optional(),
  unit: z.string().trim().min(1).max(24).optional(),
  salesPrice: z.string().regex(/^(?:0|[1-9]\\d{0,15})(?:\\.\\d{1,4})?$/).optional(),
  purchasePrice: z.string().regex(/^(?:0|[1-9]\\d{0,15})(?:\\.\\d{1,4})?$/).optional(),
}).strict().refine((value) => Object.keys(value).length > 0);
const taxChanges = z.object({
  name: z.string().trim().min(1).max(120).optional(),
  rate: z.string().regex(/^(?:0|[1-9]\\d{0,3})(?:\\.\\d{1,4})?$/).optional(),
}).strict().refine((value) => Object.keys(value).length > 0);

export async function PATCH(request: NextRequest, context: { params: Promise<{ kind: string; recordId: string }> }) {
  const user = await getAuthenticatedRequestUser(request);
  if (!user) return NextResponse.json({ error: "غير مصرح." }, { status: 401 });
  const { kind, recordId } = await context.params;
  if (!z.string().uuid().safeParse(recordId).success) return NextResponse.json({ error: "معرّف السجل غير صالح." }, { status: 400 });
  const payload: unknown = await request.json().catch(() => null);
  if (payload && typeof payload === "object" && "active" in payload) {
    const parsed = archiveSchema.safeParse(payload);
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

  if (!payload || typeof payload !== "object" || !("companyId" in payload) || typeof payload.companyId !== "string") {
    return NextResponse.json({ error: "بيانات التعديل غير صالحة." }, { status: 400 });
  }
  const companyId = payload.companyId;
  const rawChanges = "changes" in payload ? payload.changes : null;
  try {
    if (kind === "customers" || kind === "vendors") {
      if (!rawChanges || typeof rawChanges !== "object" || !validateEditableFields(kind === "customers" ? "customer" : "vendor", rawChanges as Record<string, unknown>).valid) return NextResponse.json({ error: "حقول العميل أو المورد غير صالحة." }, { status: 400 });
      const parsed = contactChanges.safeParse(rawChanges);
      if (!parsed.success) return NextResponse.json({ error: "حقول العميل أو المورد غير صالحة. العملة والرمز لا يمكن تغييرهما بعد الإنشاء." }, { status: 400 });
      const input = { companyId, recordId, actorUserId: user.id, changes: parsed.data };
      if (kind === "customers") return NextResponse.json({ data: await updateCustomer(input) });
      return NextResponse.json({ data: await updateVendor(input) });
    }
    if (kind === "items") {
      if (!rawChanges || typeof rawChanges !== "object" || !validateEditableFields("item", rawChanges as Record<string, unknown>).valid) return NextResponse.json({ error: "حقول الصنف غير صالحة." }, { status: 400 });
      const parsed = itemChanges.safeParse(rawChanges);
      if (!parsed.success) return NextResponse.json({ error: "حقول الصنف غير صالحة. نوع الصنف وربط حسابات الأستاذ ثابتة." }, { status: 400 });
      return NextResponse.json({ data: await updateItem({ companyId, recordId, actorUserId: user.id, changes: parsed.data }) });
    }
    if (kind === "tax-codes") {
      if (!rawChanges || typeof rawChanges !== "object" || !validateEditableFields("tax-code", rawChanges as Record<string, unknown>).valid) return NextResponse.json({ error: "حقول الرمز الضريبي غير صالحة." }, { status: 400 });
      const parsed = taxChanges.safeParse(rawChanges);
      if (!parsed.success) return NextResponse.json({ error: "حقول الرمز الضريبي غير صالحة. حسابات الضريبة ونطاق التطبيق ثابتة." }, { status: 400 });
      return NextResponse.json({ data: await updateTaxCode({ companyId, recordId, actorUserId: user.id, changes: parsed.data }) });
    }
    return NextResponse.json({ error: "نوع البيانات غير مدعوم." }, { status: 404 });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "تعذر تعديل السجل." }, { status: 400 });
  }
}
