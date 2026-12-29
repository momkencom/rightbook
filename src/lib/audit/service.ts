import { and, desc, eq } from "drizzle-orm";
import { assertCompanyPermission } from "@/lib/auth/permissions";
import { db } from "@/db";
import { auditEvents, users } from "@/db/schema";

export async function getAuditLog(input: {
  companyId: string; actorUserId: string; entityType?: string; limit?: number; offset?: number;
}) {
  await db.transaction(async (tx) => assertCompanyPermission(tx, input.companyId, input.actorUserId, "audit.read"));
  const limit = Math.min(Math.max(input.limit ?? 50, 1), 100);
  const offset = Math.max(input.offset ?? 0, 0);
  const conditions = [eq(auditEvents.companyId, input.companyId)];
  if (input.entityType) conditions.push(eq(auditEvents.entityType, input.entityType));
  const rows = await db.select({
    id: auditEvents.id, actorUserId: auditEvents.actorUserId,
    actorName: users.displayName, entityType: auditEvents.entityType,
    entityId: auditEvents.entityId, action: auditEvents.action,
    details: auditEvents.details, createdAt: auditEvents.createdAt,
  }).from(auditEvents).leftJoin(users, eq(users.id, auditEvents.actorUserId))
    .where(and(...conditions)).orderBy(desc(auditEvents.createdAt), desc(auditEvents.id))
    .limit(limit).offset(offset);
  return { rows, limit, offset };
}
