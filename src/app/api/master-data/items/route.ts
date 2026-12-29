import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getAuthenticatedRequestUser } from "@/lib/auth/request";
import { createItem } from "@/lib/master-data/service";
const schema = z.object({
 companyId: z.string().uuid(), sku: z.string().trim().min(1).max(60), name: z.string().trim().min(1).max(180),
 description: z.string().max(4000).optional(), kind: z.enum(["product","service"]), unit: z.string().trim().min(1).max(24),
 salesPrice: z.string().min(1).max(40), purchasePrice: z.string().min(1).max(40),
 incomeAccountId: z.string().uuid(), expenseAccountId: z.string().uuid()
});
export async function POST(request: NextRequest) {
 const user = await getAuthenticatedRequestUser(request);
 if (!user) return NextResponse.json({ error: "غير مصرح." }, { status: 401 });
 const payload: unknown = await request.json().catch(() => null);
 const parsed = schema.safeParse(payload);
 if (!parsed.success) return NextResponse.json({ error: "بيانات الصنف أو الخدمة غير صالحة." }, { status: 400 });
 try { return NextResponse.json({ item: await createItem({ ...parsed.data, actorUserId: user.id }) }, { status: 201 }); }
 catch (error) { return NextResponse.json({ error: error instanceof Error ? error.message : "تعذر إنشاء الصنف." }, { status: 400 }); }
}
