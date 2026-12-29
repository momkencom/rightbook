import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getAuthenticatedRequestUser } from "@/lib/auth/request";
import { createCustomer } from "@/lib/master-data/service";
const schema = z.object({ companyId: z.string().uuid(), code: z.string().trim().min(1).max(40), displayName: z.string().trim().min(1).max(180), currency: z.string().regex(/^[A-Za-z]{3}$/), email: z.string().email().max(254).optional(), phone: z.string().max(40).optional(), taxNumber: z.string().max(80).optional() });
export async function POST(request: NextRequest) {
 const user = await getAuthenticatedRequestUser(request);
 if (!user) return NextResponse.json({ error: "غير مصرح." }, { status: 401 });
 const payload: unknown = await request.json().catch(() => null);
 const parsed = schema.safeParse(payload);
 if (!parsed.success) return NextResponse.json({ error: "بيانات العميل غير صالحة." }, { status: 400 });
 try { return NextResponse.json({ customer: await createCustomer({ ...parsed.data, actorUserId: user.id }) }, { status: 201 }); }
 catch (error) { return NextResponse.json({ error: error instanceof Error ? error.message : "تعذر إنشاء العميل." }, { status: 400 }); }
}
