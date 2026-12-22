import { createHash } from 'crypto';
import { PrismaService } from '../prisma/prisma.service';
import {
  activeGrantedFields,
  applyDisclosurePolicy,
  canonicalFilterKey,
  matchesDirectoryFilters,
  projectPublishedFields,
  type DirectoryAudience,
  type DirectoryFilters,
  type DirectoryPurpose,
  type DirectoryValues,
  type DisclosurePolicy,
} from '../common/graph-alumni-directory-mentorship-policy-helper';
import type { AlumniDiscoveryRecord } from './alumni-field-grants.port';
import type { AlumniDmScope } from './alumni-dm-scope.service';
import type { AlumniDirectorySearchQueryDto } from './dto/alumni-directory-mentorship.dto';

/**
 * Directory computation (FR-001..FR-004). Entries are computed at query time
 * from live grants; there is no stored copy of employer, location or contact
 * data in an index. Candidates are bounded by a materialization limit inside
 * one tenant + leaf partition; past it the query denies like a suppression.
 */
export const DIRECTORY_MATERIALIZATION_LIMIT = 5000;
export const DIRECTORY_DEFAULT_PAGE = 25;

export interface DirectoryMatch {
  profileId: string;
  fields: DirectoryValues;
}

export function filtersFromQuery(
  q: AlumniDirectorySearchQueryDto,
): DirectoryFilters {
  const f: DirectoryFilters = {};
  if (q.graduationYear?.length) f.GRADUATION_YEAR = q.graduationYear;
  if (q.programme?.length) f.PROGRAMME = q.programme;
  if (q.industry?.length) f.INDUSTRY = q.industry;
  if (q.employer?.length) f.EMPLOYER = q.employer;
  if (q.locationCountry?.length) f.LOCATION_COUNTRY = q.locationCountry;
  if (q.mentorshipAvailability?.length) {
    f.MENTORSHIP_AVAILABILITY = q.mentorshipAvailability;
  }
  return f;
}

export function filterDigest(
  purpose: DirectoryPurpose,
  filters: DirectoryFilters,
): string {
  return createHash('sha256')
    .update(canonicalFilterKey(purpose, filters))
    .digest('hex');
}

/** Tenant + leaf predicate for alumni (alumni carry the leaf via their student). */
export function alumniLeafWhere(scope: AlumniDmScope) {
  return {
    tenant_id: scope.tenantId,
    students: {
      is: { tenant_id: scope.tenantId, organization_id: scope.organizationId },
    },
  };
}

/** Raw candidate values for the leaf; never leaves the server unprojected. */
export async function loadDirectoryCandidates(
  prisma: PrismaService,
  scope: AlumniDmScope,
  profileId?: string,
): Promise<{ values: Map<string, DirectoryValues>; overLimit: boolean }> {
  const rows = await prisma.alumni.findMany({
    where: {
      ...alumniLeafWhere(scope),
      ...(profileId ? { id: profileId } : {}),
    },
    select: {
      id: true,
      full_name: true,
      graduation_year: true,
      degree_obtained: true,
      current_country: true,
      alumni_employment: {
        where: { is_current: true },
        select: { company_name: true, industry: true },
        take: 1,
      },
    },
    orderBy: { id: 'asc' },
    take: DIRECTORY_MATERIALIZATION_LIMIT + 1,
  });
  const offers = await prisma.mentor_offers.findMany({
    where: {
      tenant_id: scope.tenantId,
      organization_id: scope.organizationId,
      state: 'ACTIVE',
      alumni_id: { in: rows.map((r) => r.id) },
    },
    select: { alumni_id: true },
    // Only "has an active offer" is read: one row per candidate at most.
    distinct: ['alumni_id'],
    orderBy: { alumni_id: 'asc' },
    take: rows.length,
  });
  const mentoring = new Set(offers.map((o) => o.alumni_id));
  const values = new Map<string, DirectoryValues>();
  for (const r of rows.slice(0, DIRECTORY_MATERIALIZATION_LIMIT)) {
    const job = r.alumni_employment[0];
    values.set(r.id, {
      NAME: r.full_name ?? null,
      GRADUATION_YEAR: String(r.graduation_year),
      PROGRAMME: r.degree_obtained ?? null,
      INDUSTRY: job?.industry ?? null,
      EMPLOYER: job?.company_name ?? null,
      LOCATION_COUNTRY: r.current_country ?? null,
      MENTORSHIP_AVAILABILITY: mentoring.has(r.id) ? 'AVAILABLE' : null,
    });
  }
  return { values, overLimit: rows.length > DIRECTORY_MATERIALIZATION_LIMIT };
}

/** Every match published to exactly this audience+purpose, sorted by id. */
export function computeMatches(
  values: Map<string, DirectoryValues>,
  records: Map<string, AlumniDiscoveryRecord>,
  audience: DirectoryAudience,
  purpose: DirectoryPurpose,
  filters: DirectoryFilters,
  at: Date,
): DirectoryMatch[] {
  const out: DirectoryMatch[] = [];
  for (const [id, v] of values) {
    const rec = records.get(id);
    if (!rec || rec.discoverySuspended) continue;
    const granted = activeGrantedFields(rec.grants, audience, purpose, at);
    if (!matchesDirectoryFilters(v, granted, filters)) continue;
    const fields = projectPublishedFields(v, granted);
    if (fields) out.push({ profileId: id, fields });
  }
  return out.sort((a, b) => (a.profileId < b.profileId ? -1 : 1));
}

/** Opaque keyset cursor: the last returned id only (never a hidden row). */
export function encodeDirectoryCursor(id: string): string {
  return Buffer.from(id, 'utf8').toString('base64url');
}

export function decodeDirectoryCursor(value?: string): string | null {
  if (!value) return null;
  const id = Buffer.from(value, 'base64url').toString('utf8');
  return /^[0-9a-f-]{36}$/i.test(id) ? id : '';
}

/** FR-004: rows and count are disclosed or suppressed by one identical decision. */
export function pageUnderPolicy(
  matches: DirectoryMatch[],
  policy: DisclosurePolicy | null,
  limit: number,
  after: string | null,
) {
  const decision = applyDisclosurePolicy(matches.length, policy);
  if (!decision.disclosed || after === '') {
    return { data: [] as DirectoryMatch[], disclosed: false, nextCursor: null };
  }
  const start = after ? matches.findIndex((m) => m.profileId > after) : 0;
  const slice = start < 0 ? [] : matches.slice(start, start + limit);
  const more = start >= 0 && start + limit < matches.length;
  const last = slice[slice.length - 1];
  return {
    data: slice,
    disclosed: true,
    nextCursor: more && last ? encodeDirectoryCursor(last.profileId) : null,
  };
}

/**
 * The leaf's policy version in force, or null (deny): the latest published
 * version that has started, and nothing once that one ends (an earlier version
 * never revives).
 */
export async function currentDisclosurePolicy(
  prisma: PrismaService,
  scope: AlumniDmScope,
  at: Date,
): Promise<DisclosurePolicy | null> {
  const row = await prisma.alumni_directory_disclosure_policies.findFirst({
    where: {
      tenant_id: scope.tenantId,
      organization_id: scope.organizationId,
      effective_from: { lte: at },
    },
    orderBy: [{ version: 'desc' }, { effective_from: 'desc' }],
    select: { min_cohort: true, mode: true, effective_to: true },
  });
  if (!row || row.mode !== 'DENY') return null;
  if (row.effective_to && row.effective_to <= at) return null;
  return { minCohort: row.min_cohort, mode: 'DENY' };
}
