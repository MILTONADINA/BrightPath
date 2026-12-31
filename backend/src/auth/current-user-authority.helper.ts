import { createHash } from 'node:crypto';
import type { PrismaService } from '../prisma/prisma.service';
import { withoutUnprovenPlatformLabels } from './platform-operator-authority.helper';
import { currentSchoolGrantRead } from './role-grants/current-school-role-grants.helper';

export interface CurrentUserAuthorityRow {
  role: string;
  tenant_id: string | null;
  organization_id: string | null;
  department: string | null;
  title: string | null;
}

export interface CurrentUserProfileAuthorityRow {
  tenant_id: string | null;
  organization_id: string | null;
  school_id: string | null;
}

export interface CurrentUserFamilyAuthorityRow {
  relationship_kind: 'self' | 'guardian';
  student_id: string;
  tenant_id: string;
  organization_id: string;
}

export interface CurrentUserAuthoritySnapshot {
  roleRows: readonly CurrentUserAuthorityRow[];
  profileRows: readonly CurrentUserProfileAuthorityRow[];
  familyRows: readonly CurrentUserFamilyAuthorityRow[];
}

interface CurrentUserAuthorityQueryRow {
  role_rows: CurrentUserAuthorityRow[];
  profile_rows: CurrentUserProfileAuthorityRow[];
  family_rows: CurrentUserFamilyAuthorityRow[];
}

function canonicalRows(rows: readonly unknown[]): string[] {
  return [...new Set(rows.map((row) => JSON.stringify(row)))].sort();
}

/**
 * Opaque, stable version of role provenance, profile scope, and effective
 * student/family relationships. Exact duplicate facts are immaterial.
 */
export function currentUserAuthorityVersion(
  userId: string,
  tenantId: string | null,
  snapshot: CurrentUserAuthoritySnapshot,
): string {
  const roleRows = canonicalRows(
    snapshot.roleRows.map((row) => [
      row.role,
      row.tenant_id,
      row.organization_id,
      row.department,
      row.title,
    ]),
  );
  const profileRows = canonicalRows(
    snapshot.profileRows.map((row) => [
      row.tenant_id,
      row.organization_id,
      row.school_id,
    ]),
  );
  const familyRows = canonicalRows(
    snapshot.familyRows.map((row) => [
      row.relationship_kind,
      row.student_id,
      row.tenant_id,
      row.organization_id,
    ]),
  );
  const digest = createHash('sha256')
    .update(
      JSON.stringify({ userId, tenantId, roleRows, profileRows, familyRows }),
    )
    .digest('hex');
  return `v1:${digest}`;
}

export interface CurrentUserAuthorityReadOptions {
  /**
   * False for an impersonated request: the subject's grants are never read
   * (same rule as SchoolCapabilityGuard and GET /identity/contexts).
   */
  readGrants?: boolean;
}

/**
 * ADR-006 / BP-ACCOUNT-MULTITENANT-001: the distinct leaf schools at which
 * THIS user holds a current school role grant in the session tenant, read
 * through the one shared grant predicate (currentSchoolGrantRead). No
 * session tenant answers none; a store failure propagates (INV-TRUTH-001).
 * The list is a SET claim (the portal takes a one-element list as THE
 * current school), so a read that hit its row cap (revocations are filtered
 * after the cap) is not this user's complete set and lists none.
 */
async function currentGrantSchools(
  prisma: PrismaService,
  userId: string,
  tenantId: string | null,
  options: CurrentUserAuthorityReadOptions,
): Promise<string[]> {
  if (!tenantId || options.readGrants === false) return [];
  const read = await currentSchoolGrantRead(prisma, tenantId, userId);
  if (!read.complete) return [];
  return [...new Set(read.rows.map((r) => r.organizationId))].sort();
}

export async function readCurrentUserAuthority(
  prisma: PrismaService,
  userId: string,
  tenantId: string | null,
  options: CurrentUserAuthorityReadOptions = {},
) {
  const result = await prisma.$queryRaw<CurrentUserAuthorityQueryRow[]>`
    SELECT
      COALESCE((
        SELECT jsonb_agg(
          jsonb_build_object(
            'role', ur.role,
            'tenant_id', ur.tenant_id,
            'organization_id', ur.organization_id,
            'department', ur.department,
            'title', ur.title
          ) ORDER BY ur.role, ur.tenant_id, ur.organization_id,
                     ur.department, ur.title
        )
        FROM user_roles ur
        WHERE ur.user_id = ${userId}::uuid
          AND (ur.tenant_id = ${tenantId}::uuid OR ur.tenant_id IS NULL)
      ), '[]'::jsonb) AS role_rows,
      COALESCE((
        SELECT jsonb_agg(jsonb_build_object(
          'tenant_id', p.tenant_id,
          'organization_id', p.organization_id,
          'school_id', to_jsonb(p)->>'school_id'
        ))
        FROM profiles p
        WHERE p.id = ${userId}::uuid
          AND (p.tenant_id = ${tenantId}::uuid OR p.tenant_id IS NULL)
      ), '[]'::jsonb) AS profile_rows,
      COALESCE((
        SELECT jsonb_agg(jsonb_build_object(
          'relationship_kind', relationship_rows.relationship_kind,
          'student_id', relationship_rows.student_id,
          'tenant_id', relationship_rows.tenant_id,
          'organization_id', relationship_rows.organization_id
        ))
        FROM (
          SELECT 'self'::text AS relationship_kind,
                 s.id AS student_id,
                 s.tenant_id,
                 s.organization_id
          FROM students s
          WHERE s.profile_id = ${userId}::uuid
            AND s.tenant_id = ${tenantId}::uuid
          UNION ALL
          SELECT 'guardian'::text AS relationship_kind,
                 sg.student_id,
                 sg.tenant_id,
                 s.organization_id
          FROM guardians g
          JOIN student_guardians sg ON sg.guardian_id = g.id
          JOIN students s ON s.id = sg.student_id
          WHERE g.user_id = ${userId}::uuid
            AND g.tenant_id = ${tenantId}::uuid
            AND sg.tenant_id = ${tenantId}::uuid
            AND s.tenant_id = ${tenantId}::uuid
        ) relationship_rows
      ), '[]'::jsonb) AS family_rows
  `;
  const snapshot: CurrentUserAuthoritySnapshot = {
    // INV-AUTHZ-350: the portal is told only the authority the server honours,
    // so revoking a grant also changes the authority version.
    roleRows: await withoutUnprovenPlatformLabels(
      prisma,
      userId,
      result[0]?.role_rows ?? [],
    ),
    profileRows: result[0]?.profile_rows ?? [],
    familyRows: result[0]?.family_rows ?? [],
  };
  return {
    roles: snapshot.roleRows.map((row) => row.role),
    authorityVersion: currentUserAuthorityVersion(userId, tenantId, snapshot),
    grant_schools: await currentGrantSchools(prisma, userId, tenantId, options),
  };
}
