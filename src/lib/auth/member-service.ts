import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { assertCompanyPermission } from "@/lib/auth/permissions";
import { validateRoleChange } from "./member-policy";
import { auditEvents, companies, organizationMembers, organizations, users } from "@/db/schema";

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
    const actorRole = await assertCompanyPermission(tx, input.companyId, input.actorUserId, "members.manage");
    const [company] = await tx.select({ organizationId: companies.organizationId }).from(companies)
      .where(eq(companies.id, input.companyId));
    if (!company) throw new Error("Company not found.");

    // Serialize role changes per organization so concurrent owner demotions cannot remove every owner.
    await tx.select({ id: organizations.id }).from(organizations)
      .where(eq(organizations.id, company.organizationId)).for("update");

    const [member] = await tx.select({
      id: organizationMembers.id, userId: organizationMembers.userId, role: organizationMembers.role,
    }).from(organizationMembers).where(and(
      eq(organizationMembers.id, input.memberId),
      eq(organizationMembers.organizationId, company.organizationId),
    )).for("update");
    if (!member) throw new Error("Organization member not found.");
    if (member.role === input.role) return { memberId: member.id, role: member.role };

    const owners = await tx.select({ id: organizationMembers.id }).from(organizationMembers)
      .where(and(eq(organizationMembers.organizationId, company.organizationId), eq(organizationMembers.role, "owner")));
    validateRoleChange({
      actorRole, currentRole: member.role as OrganizationRole,
      nextRole: input.role, ownerCount: owners.length,
    });

    await tx.update(organizationMembers).set({ role: input.role }).where(eq(organizationMembers.id, member.id));
    await tx.insert(auditEvents).values({
      companyId: input.companyId, actorUserId: input.actorUserId,
      entityType: "organization_member", entityId: member.id, action: "role_changed",
      details: { userId: member.userId, previousRole: member.role, newRole: input.role },
    });
    return { memberId: member.id, role: input.role };
  });
}
