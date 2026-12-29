import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getAuthenticatedRequestUser } from "@/lib/auth/request";
import { reverseJournalEntry } from "@/lib/accounting/reversal-service";

const schema = z.object({ companyId: z.string().uuid(), reversalDate: z.string().min(1), reason: z.string().trim().min(3).max(500) });

export async function POST(request: NextRequest, context: { params: Promise<{ journalEntryId: string }> }) {
  const user = await getAuthenticatedRequestUser(request);
  if (!user) return NextResponse.json({ error: "غير مصرح." }, { status: 401 });
  const { journalEntryId } = await context.params;
  if (!z.string().uuid().safeParse(journalEntryId).success) return NextResponse.json({ error: "معرّف القيد غير صالح." }, { status: 400 });
  const payload: unknown = await request.json().catch(() => null);
  const parsed = schema.safeParse(payload);
  if (!parsed.success) return NextResponse.json({ error: "بيانات عكس القيد غير صالحة." }, { status: 400 });
  try {
    const result = await reverseJournalEntry({ ...parsed.data, journalEntryId, actorUserId: user.id });
    return NextResponse.json({ result });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "تعذر عكس القيد." }, { status: 400 });
  }
}
