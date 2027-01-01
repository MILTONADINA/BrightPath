/**
 * Feature 49 FR-019: what a receipt says, read from the school's own records
 * inside the caller's transaction. Nothing comes from the request but the
 * measure and the family. Members and grants are ordered, so the same records
 * always give the same digest.
 */
import type { Prisma } from '@prisma/client';
import { collectionAllowed } from '../alumni-metric-definition.helper';
import { requestDigest } from '../alumni-outcomes-intent.helper';
import { leafWhere } from '../alumni-outcomes-scope.helper';
import type { AlumniOutcomesContext } from '../alumni-outcomes-scope.helper';
import type { SourceMember } from '../governed-evidence/evidence-contract';

export type ReceiptFamily = 'METRIC_VALUES' | 'GEOGRAPHY';
/** The one feature-50 grant purpose an outcome figure may rest on. */
export const RECEIPT_PURPOSES: ReadonlySet<string> = new Set(['RESEARCH']);
export const RECEIPT_AUDIENCE = 'STAFF';
/** A larger school is refused, never silently cut. */
export const MAX_POPULATION = 5000;
const MAX_GRANTS = 4 * MAX_POPULATION;

export const FIELD_OF = {
  METRIC_VALUES: 'EMPLOYMENT',
  GEOGRAPHY: 'LOCATION_COUNTRY',
} as const;

/** The feature-50 field an alumnus consents to for each of them. */
const CONSENT_FIELD = {
  METRIC_VALUES: 'EMPLOYER',
  GEOGRAPHY: 'COUNTRY',
} as const;

/** The measure that governs a receipt; null when it may not collect. */
export async function governingDefinition(
  tx: Prisma.TransactionClient,
  ctx: AlumniOutcomesContext,
  definitionId: string,
) {
  const row = await tx.alumni_metric_definitions.findFirst({
    where: { ...leafWhere(ctx), id: definitionId },
  });
  const usable =
    row &&
    collectionAllowed({
      ...row,
      state: row.state === 'ACTIVE' ? 'ACTIVE' : 'WITHDRAWN',
    }) &&
    RECEIPT_PURPOSES.has(row.purpose ?? '');
  return usable ? row : null;
}

/** Null when the school is over the bound. */
export async function receiptMembers(
  tx: Prisma.TransactionClient,
  ctx: AlumniOutcomesContext,
  family: ReceiptFamily,
  purpose: string,
): Promise<SourceMember[] | null> {
  const people = await tx.alumni.findMany({
    where: { ...leafWhere(ctx) },
    select: { id: true, current_country: true },
    orderBy: { id: 'asc' },
    take: MAX_POPULATION + 1,
  });
  const grants = await tx.alumni_field_visibility_grants.findMany({
    where: {
      ...leafWhere(ctx),
      field: CONSENT_FIELD[family],
      purpose,
      audience: RECEIPT_AUDIENCE,
      revoked_at: null,
    },
    orderBy: [{ alumni_id: 'asc' }, { version: 'asc' }],
    take: MAX_GRANTS + 1,
  });
  if (people.length > MAX_POPULATION || grants.length > MAX_GRANTS) {
    return null;
  }
  const jobs =
    family === 'METRIC_VALUES'
      ? await tx.alumni_employment.groupBy({
          by: ['alumni_id', 'is_current'],
          where: { alumni_id: { in: people.map((p) => p.id) } },
          orderBy: [{ alumni_id: 'asc' }, { is_current: 'asc' }],
        })
      : [];
  const employed = new Map<string, boolean>();
  for (const job of jobs) {
    employed.set(
      job.alumni_id,
      job.is_current || (employed.get(job.alumni_id) ?? false),
    );
  }
  const members = people.map((person) => ({
    subjectId: person.id,
    sourceRef: `alumni:${person.id}`,
    grants: grants
      .filter((g) => g.alumni_id === person.id)
      .map((g) => ({
        field: FIELD_OF[family],
        purpose: g.purpose,
        audience: g.audience,
        effectiveFrom: g.window_start,
        effectiveUntil: g.window_end,
        withdrawn: false,
        evidenceRef: g.receipt_id,
      })),
    // A recorded job history with no current job is an answer "no"; no record
    // at all is nonresponse, never "unemployed".
    matches: employed.get(person.id) ?? null,
    country: person.current_country?.trim().toUpperCase() || null,
    region: null,
  }));
  return family === 'GEOGRAPHY'
    ? members.filter((m) => m.country !== null)
    : members;
}

export function dataDigest(
  definition: { id: string; version: number },
  members: readonly SourceMember[],
): string {
  return requestDigest({
    definition: definition.id,
    version: definition.version,
    members,
  });
}
