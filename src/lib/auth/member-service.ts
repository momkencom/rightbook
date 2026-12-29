import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { assertCompanyPermission } from "@/lib/auth/permissions";
import { auditEvents, companies, organizationMembers, users } from "@/db/schema";

type Transaction = Parameters<Parameters<typeof db.transaction>[0]>[0];
export const organizationRoles = ["owner","admin","accountant","sales","purchasing","inventory_manager","viewer"] as const;
export type OrganizationRole = typeof organizationRoles[number];

export async function listCompanyMembers(input: { companyId: string; actorUserId: string }) {
  return db.transaction(async (tx) => {
    await assertCompanyPermission(tx, input.companyId, input.actorUserId, "company.read");
    const [company] = await tx.select({ organizationId: companies.organizationId }).from(companies)
      .where(eq(companies.id, input.companyId));
    if (!company) throw new Error("Company not found.");
    return tx.select({
      memberId: organizationMembers.id, userId: users.id,
      displayName: users.displayName, email: users.email,
      role: organizationMembers.role, joinedAt: organizationMembers.createdAt,
    }).from(organizationMembers).innerJoin(users, eq(users.id, organizationMembers.userId))
      .where(eq(organizationMembers.organizationId, company.organizationId))
      .orderBy(organizationMembers.createdAt);
  });
}

export async function updateCompanyMemberRole(input: {
  companyId: string; memberId: string; actorUserId: string; role: OrganizationRole;
}) {
  return db.transaction(async (tx) => {
    await assertCompanyPermission(tx, input.companyId, input.actorUserId, "members.manage");
    const [company] = await tx.select({ organizationId: companies.organizationId }).from(companies)
      .where(eq(companies.id, input.companyId));
    if (!company) throw new Error("Company not found.");
    const [member] = await tx.select({
      id: organizationMembers.id, userId: organizationMembers.userId, role: organizationMembers.role,
    }).from(organizationMembers).where(and(
      eq(organizationMembers.id, input.memberId),
      eq(organizationMembers.organizationId, company.organizationId),
    )).for("update");
    if (!member) throw new Error("Organization member not found.");
    if (member.role === input.role) return { memberId: member.id, role: member.role };
    if (member.role === "owner" && input.role !== "owner") {
      const owners = await tx.select({ id: organizationMembers.id }).from(organizationMembers)
        .where(and(eq(organizationMembers.organizationId, company.organizationId), eq(organizationMembers.role, "owner")));
      if (owners.length <= 1) throw new Error("The organization must retain at least one owner.");
    }
    await tx.update(organizationMembers).set({ role: input.role }).where(eq(organizationMembers.id, member.id));
    await tx.insert(auditEvents).values({
      companyId: input.companyId, actorUserId: input.actorUserId,
      entityType: "organization_member", entityId: member.id, action: "role_changed",
      details: { userId: member.userId, previousRole: member.role, newRole: input.role },
    });
    return { memberId: member.id, role: input.role };
  });
}
