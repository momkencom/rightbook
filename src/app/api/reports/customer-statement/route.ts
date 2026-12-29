import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getAuthenticatedRequestUser } from "@/lib/auth/request";
import { getCustomerStatement } from "@/lib/reports/statement-service";

const querySchema = z.object({
  companyId: z.string().uuid(),
  customerId: z.string().uuid(),
  currency: z.string().regex(/^[A-Za-z]{3}$/).transform((value) => value.toUpperCase()),
  startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  endDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
});

export async function GET(request: NextRequest) {
  const user = await getAuthenticatedRequestUser(request);
  if (!user) return NextResponse.json({ error: "غير مصرح." }, { status: 401 });
  const parsed = querySchema.safeParse(Object.fromEntries(request.nextUrl.searchParams));
  if (!parsed.success) return NextResponse.json({ error: "معايير كشف حساب العميل غير صالحة." }, { status: 400 });
  try {
    return NextResponse.json(await getCustomerStatement({ ...parsed.data, actorUserId: user.id }));
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "تعذر إعداد كشف حساب العميل." }, { status: 400 });
  }
}
