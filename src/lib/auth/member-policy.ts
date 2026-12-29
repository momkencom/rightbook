import type { OrganizationRole } from "./member-service";

export function validateRoleChange(input: {
  actorRole: string;
  currentRole: OrganizationRole;
  nextRole: OrganizationRole;
  ownerCount: number;
}) {
  const isOwner = input.actorRole === "owner";
  if (!isOwner && (input.currentRole === "owner" || input.nextRole === "owner" || input.nextRole === "admin")) {
    throw new Error("Only an owner can grant or change owner/admin roles.");
  }
  if (input.currentRole === "owner" && input.nextRole !== "owner" && input.ownerCount <= 1) {
    throw new Error("The organization must retain at least one owner.");
  }
}
