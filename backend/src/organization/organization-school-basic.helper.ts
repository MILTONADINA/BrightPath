import type { Prisma } from '@prisma/client';
import type { PrismaService } from '../prisma/prisma.service';
import {
  type ActorOrganizationScope,
  requiredOrganizationRecordScopeWhere,
} from '../common/organization-scope.helper';

export interface SchoolBasic {
  id: string;
  name: string;
  logo_url: string | null;
  code: string | null;
  type: string | null;
  motto: string | null;
  is_active: boolean;
  address: string | null;
  phone: string | null;
  email: string | null;
  website: string | null;
  city: string | null;
  // Academic/System/Communication preferences (from the settings JSON) so the
  // portal SchoolSettings controls round-trip instead of resetting on reload.
  preferences: Record<string, unknown>;
}

/**
 * INV-TENANCY-013 — the school profile is read through the caller's own
 * school scope. The "school" is an `organizations` row (`profiles.school_id`
 * is the legacy alias for the canonical `organization_id`). The WHERE carries
 * tenant + id + the school ids the caller's role rows grant; a sibling school
 * or another tenant's school matches nothing (null, rendered 404 by the
 * controller). The id in the URL never widens scope. Branding (logo_url, motto)
 * lives in the org `settings` JSON, not as columns.
 */
export async function loadSchoolBasic(
  prisma: PrismaService,
  tenantId: string,
  schoolId: string,
  scope: ActorOrganizationScope,
): Promise<SchoolBasic | null> {
  const where: Prisma.organizationsWhereInput = {
    id: schoolId,
    tenant_id: tenantId,
    ...(scope.tenantWide
      ? {}
      : { AND: [requiredOrganizationRecordScopeWhere(scope, 'id')] }),
  };
  const org = await prisma.organizations.findFirst({
    where,
    select: {
      id: true,
      name: true,
      code: true,
      type: true,
      is_active: true,
      settings: true,
      address: true,
      phone: true,
      email: true,
      website: true,
      city: true,
    },
  });

  if (!org) {
    return null;
  }

  const settings = (org.settings as Record<string, unknown> | null) ?? {};
  const logoUrl =
    typeof settings.logo_url === 'string' ? settings.logo_url : null;
  const motto = typeof settings.motto === 'string' ? settings.motto : null;
  const preferences =
    settings.preferences && typeof settings.preferences === 'object'
      ? (settings.preferences as Record<string, unknown>)
      : {};

  return {
    id: org.id,
    name: org.name,
    logo_url: logoUrl,
    code: org.code ?? null,
    type: org.type ?? null,
    motto,
    is_active: org.is_active ?? true,
    address: org.address ?? null,
    phone: org.phone ?? null,
    email: org.email ?? null,
    website: org.website ?? null,
    city: org.city ?? null,
    preferences,
  };
}
