/**
 * Feature 11 (b0101, PROVISIONAL): what a country profile cites is a stored
 * record, and publication takes only verified ones. The reference keeps the
 * `<path>@sha256:<hex>` form of the catalogue validator.
 */
import { createHash } from 'node:crypto';
import type { Prisma } from '@prisma/client';
import { COUNTRY_PROFILE_DEPENDENT_CLAIMS } from '../common/country-profiles/profile-proposal.validator';

const PREFIX = 'country-evidence-record/';
const REF =
  /^country-evidence-record\/([0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12})@sha256:([0-9a-f]{64})$/;

export function evidenceDigest(content: {
  record_title: string;
  record_source: string;
  source_date: string;
}): string {
  return createHash('sha256')
    .update(
      JSON.stringify([
        content.record_title,
        content.record_source,
        content.source_date,
      ]),
    )
    .digest('hex');
}

export const evidenceRef = (id: string, digest: string): string =>
  `${PREFIX}${id}@sha256:${digest}`;

export interface PublicationBlocker {
  claim: string;
  problem: 'NO_EVIDENCE' | 'NOT_VERIFIED';
}

/** What still stands between a stored proposal and its publication. */
export async function publicationBlockers(
  db: Pick<Prisma.TransactionClient, 'country_evidence_records'>,
  row: { evidence_refs: unknown; device_envelope_ref: string | null },
): Promise<PublicationBlocker[]> {
  const stored = (row.evidence_refs ?? {}) as Record<string, string[]>;
  const claims: [string, string[]][] = [
    ...COUNTRY_PROFILE_DEPENDENT_CLAIMS.map((claim): [string, string[]] => [
      claim,
      stored[claim] ?? [],
    ]),
    [
      'device_envelope_ref',
      row.device_envelope_ref ? [row.device_envelope_ref] : [],
    ],
  ];
  const ids = claims
    .flatMap(([, refs]) => refs.map((ref) => REF.exec(ref)?.[1]))
    .filter((id): id is string => id !== undefined);
  const verified = ids.length
    ? await db.country_evidence_records.findMany({
        where: { id: { in: [...new Set(ids)] }, verified_by: { not: null } },
        select: { id: true, content_digest: true },
        take: ids.length,
      })
    : [];
  const known = new Set(
    verified.map((r) => evidenceRef(r.id, r.content_digest)),
  );
  return claims.flatMap(([claim, refs]): PublicationBlocker[] => {
    if (refs.length === 0) return [{ claim, problem: 'NO_EVIDENCE' }];
    return refs.every((ref) => known.has(ref))
      ? []
      : [{ claim, problem: 'NOT_VERIFIED' }];
  });
}
