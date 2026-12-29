import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getAuthenticatedRequestUser } from "@/lib/auth/request";
import { createWarehouse } from "@/lib/inventory/service";
const schema = z.object({ companyId: z.string().uuid(), code: z.string().trim().min(1).max(40), name: z.string().trim().min(1).max(180) });
export async function POST(request: NextRequest) {
 const user = await getAuthenticatedRequestUser(request);
 if (!user) return NextResponse.json({ error: "غير مصرح." }, { status: 401 });
 const payload: unknown = await request.json().catch(() => null);
 const parsed = schema.safeParse(payload);
 if (!parsed.success) return NextResponse.json({ error: "بيانات المستودع غير صالحة." }, { status: 400 });
 try { return NextResponse.json({ warehouse: await createWarehouse({ ...parsed.data, actorUserId: user.id }) }, { status: 201 }); }
 catch (error) { return NextResponse.json({ error: error instanceof Error ? error.message : "تعذر إنشاء المستودع." }, { status: 400 }); }
}
