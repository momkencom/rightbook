import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getAuthenticatedRequestUser } from "@/lib/auth/request";
import { createTaxCode } from "@/lib/master-data/service";
const schema = z.object({
 companyId: z.string().uuid(), code: z.string().trim().min(1).max(30), name: z.string().trim().min(1).max(120),
 rate: z.string().min(1).max(20), appliesTo: z.enum(["sales","purchase","both"]),
 liabilityAccountId: z.string().uuid().optional(), recoverableAccountId: z.string().uuid().optional()
});
export async function POST(request: NextRequest) {
 const user = await getAuthenticatedRequestUser(request);
 if (!user) return NextResponse.json({ error: "غير مصرح." }, { status: 401 });
 const payload: unknown = await request.json().catch(() => null);
 const parsed = schema.safeParse(payload);
 if (!parsed.success) return NextResponse.json({ error: "بيانات الرمز الضريبي غير صالحة." }, { status: 400 });
 try { return NextResponse.json({ taxCode: await createTaxCode({ ...parsed.data, actorUserId: user.id }) }, { status: 201 }); }
 catch (error) { return NextResponse.json({ error: error instanceof Error ? error.message : "تعذر إنشاء الرمز الضريبي." }, { status: 400 }); }
}
