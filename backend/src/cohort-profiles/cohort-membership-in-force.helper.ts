/**
 * Membership a reader may use (FR-011). Per tenant and cohort the latest
 * publication in force at the read time decides and overrides an older
 * cohort_members row; with none in force that row is read exactly as before.
 */
import { Prisma } from '@prisma/client';
import type { PrismaService } from '../prisma/prisma.service';
import { whenApplied } from './cohort-profiles-schema';

/** Cohorts one tenant can appear in; each contributes its latest version. */
const TENANT_COHORT_LIMIT = 100;

export async function activeCohortKey(
  prisma: PrismaService,
  tenantId: string,
  now: Date,
): Promise<string | null> {
  const versions = await whenApplied(
    () =>
      prisma.cohort_membership_versions.findMany({
        where: { tenant_id: tenantId, effective_from: { lte: now } },
        select: { cohort_key: true, status: true, effective_from: true },
        orderBy: [{ cohort_key: 'asc' }, { version: 'desc' }],
        distinct: ['cohort_key'],
        take: TENANT_COHORT_LIMIT,
      }),
    [],
  );
  if (versions.length === 0) {
    const member = await prisma.cohort_members.findFirst({
      where: { tenant_id: tenantId, status: 'ACTIVE' },
      select: { cohort_key: true },
      orderBy: { created_at: 'desc' },
    });
    return member?.cohort_key ?? null;
  }
  const legacy = await prisma.cohort_members.findFirst({
    where: {
      tenant_id: tenantId,
      status: 'ACTIVE',
      cohort_key: { notIn: versions.map((v) => v.cohort_key) },
    },
    select: { cohort_key: true, created_at: true },
    orderBy: { created_at: 'desc' },
  });
  const candidates = versions
    .filter((v) => v.status === 'ACTIVE')
    .map((v) => ({ cohort_key: v.cohort_key, since: v.effective_from }));
  if (legacy) {
    candidates.push({
      cohort_key: legacy.cohort_key,
      since: legacy.created_at,
    });
  }
  candidates.sort((a, b) => b.since.getTime() - a.since.getTime());
  return candidates[0]?.cohort_key ?? null;
}

export interface MembershipRow {
  id: string;
  cohort_key: string;
  tenant_id: string;
  status: string;
  created_at: Date;
}

/**
 * True once any publication decides the platform membership list. Cross-tenant
 * by design: this and the list below serve the platform control plane only.
 */
export async function hasMembershipInForce(
  prisma: PrismaService,
  now: Date,
): Promise<boolean> {
  const any = await whenApplied(
    () =>
      prisma.$queryRaw<{ one: number }[]>(Prisma.sql`
        SELECT 1 AS one FROM public.cohort_membership_versions
        WHERE effective_from <= ${now} LIMIT 1
      `),
    [],
  );
  return any.length > 0;
}

/**
 * Keyset rows of the platform (cross-tenant, control-plane) membership list:
 * versions in force, plus the cohort_members rows no version overrides.
 */
export function mergedMembershipRows(
  prisma: PrismaService,
  now: Date,
  take: number,
  cursor: string | null,
): Promise<MembershipRow[]> {
  return prisma.$queryRaw<MembershipRow[]>(Prisma.sql`
    WITH in_force AS (
      SELECT DISTINCT ON (tenant_id, cohort_key)
        id, cohort_key, tenant_id, status, effective_from AS created_at
      FROM public.cohort_membership_versions
      WHERE effective_from <= ${now}
      ORDER BY tenant_id, cohort_key, version DESC
    ), members AS (
      SELECT id, cohort_key, tenant_id, status, created_at FROM in_force
      UNION ALL
      SELECT m.id, m.cohort_key, m.tenant_id, m.status, m.created_at
      FROM public.cohort_members m
      WHERE NOT EXISTS (
        SELECT 1 FROM in_force f
        WHERE f.tenant_id = m.tenant_id AND f.cohort_key = m.cohort_key
      )
    )
    SELECT id, cohort_key, tenant_id, status, created_at FROM members
    WHERE ${cursor}::uuid IS NULL OR (created_at, id) < (
      SELECT c.created_at, c.id FROM members c WHERE c.id = ${cursor}::uuid
    )
    ORDER BY created_at DESC, id DESC
    LIMIT ${take}
  `);
}
