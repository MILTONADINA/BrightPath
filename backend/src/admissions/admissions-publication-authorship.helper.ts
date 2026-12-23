import { Prisma } from '@prisma/client';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import {
  AdmissionPolicyAuthorship,
  AdmissionPublication,
  policyColumns,
  PublicationActor,
} from './admissions-policy-publication-input.helper';

/**
 * The server's own record of who authored the values being published (feature
 * 04 FR-023, feature 30 FR-028). Returns the publisher when they are among the
 * authors, otherwise one other author, otherwise nobody: the three answers the
 * own-work rule needs, without loading every record.
 */
export async function recordedAuthors(
  tx: Pick<Prisma.TransactionClient, 'admission_publication_authorships'>,
  actor: PublicationActor,
  dto: AdmissionPublication,
): Promise<string[]> {
  const values = policyColumns(dto);
  const where = {
    tenant_id: actor.tenantId,
    organization_id: dto.organization_id,
    kind: dto.kind,
    ...values,
    allowed_evidence_purposes: { equals: values.allowed_evidence_purposes },
  };
  const select = { authored_by: true } as const;
  const own = await tx.admission_publication_authorships.findFirst({
    where: { ...where, authored_by: actor.userId },
    select,
  });
  const row =
    own ??
    (await tx.admission_publication_authorships.findFirst({ where, select }));
  return row ? [row.authored_by] : [];
}

type RecordedValues = ReturnType<typeof policyColumns>;

/** A retried intent returns its first record; anything else is a reused key. */
export function replayAuthorship<
  T extends { kind: string; authored_by: string } & {
    [K in keyof RecordedValues]: unknown;
  },
>(row: T, authorId: string, dto: AdmissionPolicyAuthorship): T {
  const expected = policyColumns(dto);
  const same =
    row.kind === dto.kind &&
    row.authored_by === authorId &&
    row.deadline_policy_ref === expected.deadline_policy_ref &&
    row.terms_version === expected.terms_version &&
    // Both lists are stored sorted, so one set has one written form.
    JSON.stringify(row.allowed_evidence_purposes) ===
      JSON.stringify(expected.allowed_evidence_purposes) &&
    row.programme_id === expected.programme_id &&
    row.period_id === expected.period_id &&
    row.capacity === expected.capacity;
  if (!same)
    throw new DomainException(
      ErrorCode.IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST,
      'Authorship intent already has different content.',
    );
  return row;
}
