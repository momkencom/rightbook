import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getAuthenticatedRequestUser } from "@/lib/auth/request";
import { transferInventoryBetweenWarehouses } from "@/lib/inventory/service";

const schema = z.object({
  companyId: z.string().uuid(),
  itemId: z.string().uuid(),
  sourceWarehouseId: z.string().uuid(),
  destinationWarehouseId: z.string().uuid(),
  movementDate: z.string().min(1),
  quantity: z.string().min(1).max(40),
  notes: z.string().max(1000).optional(),
}).refine((value) => value.sourceWarehouseId !== value.destinationWarehouseId, {
  message: "يجب اختيار مستودعين مختلفين.",
});

export async function POST(request: NextRequest) {
  const user = await getAuthenticatedRequestUser(request);
  if (!user) return NextResponse.json({ error: "غير مصرح." }, { status: 401 });
  const payload: unknown = await request.json().catch(() => null);
  const parsed = schema.safeParse(payload);
  if (!parsed.success) return NextResponse.json({ error: "بيانات تحويل المخزون غير صالحة." }, { status: 400 });
  try {
    return NextResponse.json({
      transfer: await transferInventoryBetweenWarehouses({ ...parsed.data, actorUserId: user.id }),
    }, { status: 201 });
  } catch (error) {
    return NextResponse.json({
      error: error instanceof Error ? error.message : "تعذر تحويل المخزون.",
    }, { status: 400 });
  }
}
