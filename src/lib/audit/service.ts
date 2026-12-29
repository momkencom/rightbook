import { and, desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { auditEvents, companies, organizationMembers, users } from "@/db/schema";

export async function getAuditLog(input: {
  companyId: string; actorUserId: string; entityType?: string; limit?: number; offset?: number;
}) {
  const [company] = await db.select({ organizationId: companies.organizationId }).from(companies)
    .where(eq(companies.id, input.companyId));
  if (!company) throw new Error("Company not found.");
  const [member] = await db.select({ id: organizationMembers.id }).from(organizationMembers)
    .where(and(eq(organizationMembers.organizationId, company.organizationId), eq(organizationMembers.userId, input.actorUserId)));
  if (!member) throw new Error("Actor is not a member of the owning organization.");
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
