import { BadRequestException, ConflictException } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import type {
  ProgressionPolicyActor,
  ProgressionPolicyDraft,
  ProgressionPolicyRecord,
} from './progression-policy-contract';

type Tx = Prisma.TransactionClient;

/** The four kinds of record a school's progression policy cites. */
export const POLICY_REFERENCE_KINDS = [
  'rule',
  'evidence',
  'notice',
  'appeal',
] as const;
export type PolicyReferenceKind = (typeof POLICY_REFERENCE_KINDS)[number];

export interface PolicyReferenceInput {
  intent_id: string;
  kind: PolicyReferenceKind;
  title: string;
  body: string;
}

export interface PolicyReferenceRow {
  id: string;
  reference_no: number;
  kind: string;
  code: string;
  title: string;
  body: string;
  created_at: Date;
}

export const schoolOf = (actor: ProgressionPolicyActor) => ({
  tenant_id: actor.tenantId,
  organization_id: actor.organizationId,
});

/** What an answer states of a reference; who added it stays on the server. */
export function referenceView(row: PolicyReferenceRow) {
  return {
    id: row.id,
    reference_no: row.reference_no,
    kind: row.kind,
    code: row.code,
    title: row.title,
    body: row.body,
    created_at: row.created_at.toISOString(),
  };
}

/** The three records behind a drafter's or an approver's own decision. */
const decisionUses = (record: ProgressionPolicyRecord) =>
  [record.reason_ref, record.evidence_ref, record.provenance_ref].map(
    (code) => ['evidence', code] as const,
  );

/**
 * FR-012 (f): every reference is a stored record of the acting school and of
 * the kind its place asks for. Another school's record, another kind and an
 * unknown one read alike, so the answer tells nothing about another school.
 */
async function requireReferences(
  tx: Tx,
  actor: ProgressionPolicyActor,
  uses: readonly (readonly [PolicyReferenceKind, string])[],
): Promise<void> {
  const codes = [...new Set(uses.map(([, code]) => code))];
  const rows = await tx.progression_policy_references.findMany({
    where: { ...schoolOf(actor), code: { in: codes } },
    select: { code: true, kind: true },
    take: codes.length,
  });
  const kinds = new Map(rows.map((row) => [row.code, row.kind]));
  if (!uses.every(([kind, code]) => kinds.get(code) === kind))
    throw new BadRequestException(
      'Choose references of this school, each of the kind its field asks for.',
    );
}

export const requireDecisionReferences = (
  tx: Tx,
  actor: ProgressionPolicyActor,
  record: ProgressionPolicyRecord,
) => requireReferences(tx, actor, decisionUses(record));

export const requireDraftReferences = (
  tx: Tx,
  actor: ProgressionPolicyActor,
  input: ProgressionPolicyDraft,
) =>
  requireReferences(tx, actor, [
    ['rule', input.rule_ref],
    ['notice', input.notice_ref],
    ['appeal', input.appeal_ref],
    ...input.required_evidence.map((code) => ['evidence', code] as const),
    ...decisionUses(input),
  ]);

/** Newest first, below `before`, at most 100, with completeness. */
export async function pageOfReferences(
  tx: Tx,
  actor: ProgressionPolicyActor,
  query: { kind?: PolicyReferenceKind; limit: number; before?: number },
) {
  const { kind, limit, before } = query;
  if (!Number.isInteger(limit) || limit < 1 || limit > 100)
    throw new ConflictException('Invalid reference page.');
  const rows = await tx.progression_policy_references.findMany({
    where: {
      ...schoolOf(actor),
      ...(kind ? { kind } : {}),
      ...(before === undefined ? {} : { reference_no: { lt: before } }),
    },
    orderBy: { reference_no: 'desc' },
    take: limit + 1,
  });
  const page = rows.slice(0, limit);
  const more = rows.length > limit;
  return {
    data: page.map(referenceView),
    next_cursor: more ? page[page.length - 1].reference_no : null,
    pagination: 'LIVE_KEYSET' as const,
    complete: !more,
  };
}
