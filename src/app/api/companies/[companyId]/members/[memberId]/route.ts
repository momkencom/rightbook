import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getAuthenticatedRequestUser } from "@/lib/auth/request";
import { updateCompanyMemberRole } from "@/lib/auth/member-service";

const schema = z.object({ role: z.enum(["owner","admin","accountant","sales","purchasing","inventory_manager","viewer"]) });

export async function PATCH(request: NextRequest, context: { params: Promise<{ companyId: string; memberId: string }> }) {
  const user = await getAuthenticatedRequestUser(request);
  if (!user) return NextResponse.json({ error: "غير مصرح." }, { status: 401 });
  const { companyId, memberId } = await context.params;
  if (!z.string().uuid().safeParse(companyId).success || !z.string().uuid().safeParse(memberId).success) {
    return NextResponse.json({ error: "معرّف الشركة أو العضو غير صالح." }, { status: 400 });
  }
  const payload: unknown = await request.json().catch(() => null);
  const parsed = schema.safeParse(payload);
  if (!parsed.success) return NextResponse.json({ error: "الدور المطلوب غير صالح." }, { status: 400 });
  try {
    return NextResponse.json({ member: await updateCompanyMemberRole({ companyId, memberId, actorUserId: user.id, role: parsed.data.role }) });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "تعذر تحديث دور العضو." }, { status: 400 });
  }
}
