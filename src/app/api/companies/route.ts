import { eq } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { hasPermission } from "@/lib/auth/permissions";
import { companies, organizationMembers, organizations } from "@/db/schema";
import { getAuthenticatedRequestUser } from "@/lib/auth/request";

export async function GET(request: NextRequest) {
  const user = await getAuthenticatedRequestUser(request);
  if (!user) return NextResponse.json({ error: "غير مصرح." }, { status: 401 });
  const rows = await db.select({
    id: companies.id, name: companies.name, baseCurrency: companies.baseCurrency, role: organizationMembers.role,
    organizationId: organizations.id, organizationName: organizations.name,
  }).from(companies)
    .innerJoin(organizations, eq(organizations.id, companies.organizationId))
    .innerJoin(organizationMembers, eq(organizationMembers.organizationId, organizations.id))
    .where(eq(organizationMembers.userId, user.id));
  return NextResponse.json({ companies: rows.filter((company) => hasPermission(company.role, "company.read")) });
}
