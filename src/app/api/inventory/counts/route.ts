import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getAuthenticatedRequestUser } from "@/lib/auth/request";
import { recordInventoryCount } from "@/lib/inventory/service";

const schema = z.object({
  companyId: z.string().uuid(),
  itemId: z.string().uuid(),
  warehouseId: z.string().uuid(),
  countDate: z.string().min(1),
  countedQuantity: z.string().min(1).max(40),
  unitCostWhenEmpty: z.string().min(1).max(40).optional(),
  notes: z.string().max(1000).optional(),
});

export async function POST(request: NextRequest) {
  const user = await getAuthenticatedRequestUser(request);
  if (!user) return NextResponse.json({ error: "غير مصرح." }, { status: 401 });
  const payload: unknown = await request.json().catch(() => null);
  const parsed = schema.safeParse(payload);
  if (!parsed.success) return NextResponse.json({ error: "بيانات جرد المخزون غير صالحة." }, { status: 400 });
  try {
    return NextResponse.json({
      count: await recordInventoryCount({ ...parsed.data, actorUserId: user.id }),
    }, { status: 201 });
  } catch (error) {
    return NextResponse.json({
      error: error instanceof Error ? error.message : "تعذر تسجيل جرد المخزون.",
    }, { status: 400 });
  }
}
