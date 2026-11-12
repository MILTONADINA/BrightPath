import type { PrismaService } from '../prisma/prisma.service';
import {
  escapeFreeText,
  grantedFields,
  type AlumniAudience,
  type AlumniDisclosableField,
  type AlumniGrantPurpose,
  type FieldGrant,
} from '../common/graph-alumni-profile-consent-policy-helper';
import { loadLatestFieldGrants } from './alumni-field-visibility.helper';

/**
 * BPB-ALUMNI-PROFILE-CONSENT D3/D4 - read-time disclosure filter (FR-002,
 * FR-005, FR-007, FR-008, FR-009, FR-012, FR-013, SC-002).
 *
 * Every staff and directory read passes through `discloseAlumniRows`. A field
 * leaves the server only when its own (field, purpose, audience) grant is
 * effective at evaluation time. Contact values are never emitted here (they
 * live in the contact partition), legacy copies (`is_contactable`,
 * `current_email`, `current_phone`, `linkedin_url`, `degree_obtained`,
 * `graduation_year`) are never emitted, and free text is escaped.
 */

type EmploymentRow = {
  company_name?: string | null;
  job_title?: string | null;
  industry?: string | null;
  is_current?: boolean | null;
};

export type AlumniReadRow = {
  id: string;
  tenant_id: string;
  student_id: string;
  status?: string | null;
  full_name?: string | null;
  identity_version?: number | null;
  current_city?: string | null;
  current_country?: string | null;
  alumni_employment?: EmploymentRow[];
  [key: string]: unknown;
};

/**
 * Allow-list of identity keys that leave on every staff read. Anything else on
 * the row (legacy copies such as `is_contactable`, `current_email`,
 * `current_phone`, `linkedin_url`, `degree_obtained`, `graduation_year`, and
 * any future column) is withheld unless a field grant releases it below.
 */
const IDENTITY_KEYS = new Set([
  'id',
  'tenant_id',
  'student_id',
  'status',
  'full_name',
  'identity_version',
  'last_class_id',
  'students',
  'classes',
  'alumni_event_registrations',
]);

export interface DisclosureExtras {
  freeText: Map<
    string,
    Array<{
      field: string;
      body: string;
      verification_label: string;
      position: number;
    }>
  >;
  links: Map<string, Array<{ destination_class: string; url: string }>>;
}

export async function loadDisclosureExtras(
  prisma: PrismaService,
  tenantId: string,
  organizationIds: string[] | null,
  alumniIds: string[],
): Promise<DisclosureExtras> {
  const ids = alumniIds.slice(0, 100);
  const where = {
    tenant_id: tenantId,
    ...(organizationIds ? { organization_id: { in: organizationIds } } : {}),
    alumni_id: { in: ids },
    superseded_at: null,
  };
  const [text, links] = ids.length
    ? await Promise.all([
        prisma.alumni_free_text.findMany({
          where,
          select: {
            alumni_id: true,
            field: true,
            body: true,
            verification_label: true,
            position: true,
          },
          orderBy: [
            { alumni_id: 'asc' },
            { field: 'asc' },
            { position: 'asc' },
          ],
          take: ids.length * 21,
        }),
        prisma.alumni_external_profiles.findMany({
          where,
          select: { alumni_id: true, destination_class: true, url: true },
          take: ids.length * 4,
        }),
      ])
    : [[], []];
  const group = <T extends { alumni_id: string }>(rows: T[]) => {
    const map = new Map<string, T[]>();
    for (const row of rows) {
      map.set(row.alumni_id, [...(map.get(row.alumni_id) ?? []), row]);
    }
    return map;
  };
  return { freeText: group(text), links: group(links) };
}

function employmentFor(
  rows: EmploymentRow[] | undefined,
  fields: Set<AlumniDisclosableField>,
) {
  const keep = {
    company_name: fields.has('EMPLOYER'),
    job_title: fields.has('OCCUPATION'),
    industry: fields.has('INDUSTRY'),
  };
  if (!keep.company_name && !keep.job_title && !keep.industry) return [];
  return (rows ?? []).map((row) => ({
    ...(keep.company_name ? { company_name: row.company_name ?? null } : {}),
    ...(keep.job_title ? { job_title: row.job_title ?? null } : {}),
    ...(keep.industry ? { industry: row.industry ?? null } : {}),
    is_current: row.is_current ?? null,
  }));
}

/** Projects one row to the fields its grants permit for this audience. */
export function discloseAlumniRow(
  row: AlumniReadRow,
  grants: ReadonlyArray<FieldGrant>,
  extras: DisclosureExtras,
  audience: AlumniAudience,
  purpose: AlumniGrantPurpose,
  at: Date,
) {
  const fields = grantedFields(grants, audience, purpose, at);
  const base: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(row)) {
    if (IDENTITY_KEYS.has(key)) base[key] = value;
  }
  const text = extras.freeText.get(row.id) ?? [];
  const bio = text.find((t) => t.field === 'BIO');
  const achievements = text.filter((t) => t.field === 'ACHIEVEMENTS');
  const link = extras.links.get(row.id)?.[0];
  return {
    ...base,
    alumni_employment: employmentFor(row.alumni_employment, fields),
    ...(fields.has('CITY') ? { current_city: row.current_city ?? null } : {}),
    ...(fields.has('COUNTRY')
      ? { current_country: row.current_country ?? null }
      : {}),
    ...(fields.has('EXTERNAL_LINK') && link
      ? {
          external_profile: {
            destination_class: link.destination_class,
            url: link.url,
          },
        }
      : {}),
    ...(fields.has('BIOGRAPHY') && bio
      ? {
          biography: {
            text: escapeFreeText(bio.body),
            verification_label: bio.verification_label,
          },
        }
      : {}),
    ...(fields.has('ACHIEVEMENTS') && achievements.length
      ? {
          achievements: achievements.map((a) => ({
            text: escapeFreeText(a.body),
            verification_label: a.verification_label,
          })),
        }
      : {}),
    disclosure: {
      audience,
      purpose,
      granted_fields: [...fields].filter((f) => f !== 'CONTACT').sort(),
    },
  };
}

/** FR-012: staff reads see only fields the alumnus granted to STAFF. */
export function discloseForStaff(
  prisma: PrismaService,
  tenantId: string,
  scope: { tenantWide: boolean; organizationIds: string[] } | undefined,
  rows: Array<{ id: string }>,
) {
  return discloseAlumniRows(
    prisma,
    tenantId,
    scope?.tenantWide ? null : (scope?.organizationIds ?? []),
    rows as AlumniReadRow[],
    'STAFF',
    'DIRECTORY',
    new Date(),
  );
}

/** Bounded page filter: loads grants and extras once for at most 100 rows. */
export async function discloseAlumniRows(
  prisma: PrismaService,
  tenantId: string,
  organizationIds: string[] | null,
  rows: AlumniReadRow[],
  audience: AlumniAudience,
  purpose: AlumniGrantPurpose,
  at: Date,
) {
  const ids = rows.slice(0, 100).map((r) => r.id);
  const [grants, extras] = await Promise.all([
    loadLatestFieldGrants({ prisma }, tenantId, organizationIds, ids),
    loadDisclosureExtras(prisma, tenantId, organizationIds, ids),
  ]);
  return rows.map((row) =>
    discloseAlumniRow(
      row,
      grants.get(row.id) ?? [],
      extras,
      audience,
      purpose,
      at,
    ),
  );
}
