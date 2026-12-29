import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { companies, organizationMembers } from "@/db/schema";

export type Permission =
  | "company.read" | "members.manage" | "master_data.read" | "master_data.write"
  | "sales.read" | "sales.write" | "purchasing.read" | "purchasing.write"
  | "accounting.read" | "accounting.write" | "banking.read" | "banking.write"
  | "inventory.read" | "inventory.write" | "reports.read" | "audit.read";

const all: Permission[] = [
  "company.read","members.manage","master_data.read","master_data.write","sales.read","sales.write",
  "purchasing.read","purchasing.write","accounting.read","accounting.write",
  "banking.read","banking.write","inventory.read","inventory.write","reports.read","audit.read",
];

const rolePermissions: Record<string, Permission[]> = {
  owner: all,
  admin: all,
  accountant: ["company.read","master_data.read","sales.read","sales.write","purchasing.read","purchasing.write","accounting.read","accounting.write","banking.read","banking.write","inventory.read","reports.read","audit.read"],
  sales: ["company.read","master_data.read","master_data.write","sales.read","sales.write","reports.read"],
  purchasing: ["company.read","master_data.read","master_data.write","purchasing.read","purchasing.write","inventory.read","inventory.write","reports.read"],
  inventory_manager: ["company.read","master_data.read","master_data.write","inventory.read","inventory.write","reports.read"],
  viewer: ["company.read","master_data.read","sales.read","purchasing.read","accounting.read","banking.read","inventory.read","reports.read","audit.read"],
};

export function hasPermission(role: string, permission: Permission): boolean {
  return rolePermissions[role]?.includes(permission) ?? false;
}

type Transaction = Parameters<Parameters<typeof db.transaction>[0]>[0];

export async function assertCompanyPermission(
  tx: Transaction,
  companyId: string,
  actorUserId: string,
  permission: Permission,
): Promise<string> {
  const [company] = await tx.select({ organizationId: companies.organizationId })
    .from(companies).where(eq(companies.id, companyId));
  if (!company) throw new Error("Company not found.");
  const [member] = await tx.select({ role: organizationMembers.role }).from(organizationMembers)
    .where(and(
      eq(organizationMembers.organizationId, company.organizationId),
      eq(organizationMembers.userId, actorUserId),
    ));
  if (!member) throw new Error("Actor is not a member of the owning organization.");
  if (!hasPermission(member.role, permission)) throw new Error("Permission denied: " + permission + ".");
  return member.role;
}
