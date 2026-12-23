import { Prisma } from '@prisma/client';
import {
  AdmissionPublication,
  PublicationActor,
} from './admissions-policy-publication-input.helper';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import {
  provenanceData,
  sameProvenance,
} from './admissions-publication-provenance.helper';

type PublishedRow =
  | Prisma.admission_policy_versionsGetPayload<object>
  | Prisma.admission_expiry_policy_versionsGetPayload<object>
  | Prisma.admission_capacity_versionsGetPayload<object>;

/** Which version chain: the school and family, and for capacity its place. */
export type PublicationTarget = { organization_id: string } & (
  | { kind: 'CAPACITY'; programme_id: string; period_id: string }
  | { kind: 'EVIDENCE_CRITERIA' | 'OFFER_TERMS' | 'EXPIRY' }
);

export function publicationScope(
  actor: PublicationActor,
  dto: { organization_id: string },
) {
  return { tenant_id: actor.tenantId, organization_id: dto.organization_id };
}

export async function findPublicationIntent(
  tx: Prisma.TransactionClient,
  actor: PublicationActor,
  dto: AdmissionPublication,
) {
  const where = { ...publicationScope(actor, dto), intent_id: dto.intent_id };
  if (dto.kind === 'CAPACITY')
    return tx.admission_capacity_versions.findFirst({ where });
  if (dto.kind === 'EXPIRY')
    return tx.admission_expiry_policy_versions.findFirst({ where });
  return tx.admission_policy_versions.findFirst({ where });
}

export async function latestPublication(
  tx: Prisma.TransactionClient,
  actor: PublicationActor,
  dto: PublicationTarget,
) {
  const scope = publicationScope(actor, dto);
  const orderBy = { version: 'desc' } as const;
  if (dto.kind === 'CAPACITY')
    return tx.admission_capacity_versions.findFirst({
      where: {
        ...scope,
        programme_id: dto.programme_id,
        period_id: dto.period_id,
      },
      orderBy,
    });
  if (dto.kind === 'EXPIRY')
    return tx.admission_expiry_policy_versions.findFirst({
      where: scope,
      orderBy,
    });
  return tx.admission_policy_versions.findFirst({
    where: { ...scope, policy_kind: dto.kind },
    orderBy,
  });
}

export async function insertPublication(
  tx: Prisma.TransactionClient,
  actor: PublicationActor,
  dto: AdmissionPublication,
) {
  const data = {
    ...provenanceData(dto),
    ...publicationScope(actor, dto),
    version: dto.base_version + 1,
    signed_by: actor.userId,
    grant_id: dto.grant_id,
    signoff_ref: dto.signoff_ref,
    intent_id: dto.intent_id,
  };
  if (dto.kind === 'CAPACITY')
    return tx.admission_capacity_versions.create({
      data: {
        ...data,
        programme_id: dto.programme_id,
        period_id: dto.period_id,
        capacity: dto.capacity,
      },
    });
  if (dto.kind === 'EXPIRY')
    return tx.admission_expiry_policy_versions.create({
      data: {
        ...data,
        deadline_policy_ref: dto.deadline_policy_ref,
      },
    });
  return tx.admission_policy_versions.create({
    data: {
      ...data,
      policy_kind: dto.kind,
      deadline_policy_ref: dto.deadline_policy_ref,
      allowed_evidence_purposes:
        dto.kind === 'EVIDENCE_CRITERIA' ? dto.allowed_evidence_purposes : [],
      terms_version: dto.kind === 'OFFER_TERMS' ? dto.terms_version : null,
    },
  });
}

export function replayPublication(
  row: PublishedRow,
  actor: PublicationActor,
  dto: AdmissionPublication,
) {
  let same =
    row.version === dto.base_version + 1 &&
    row.signed_by === actor.userId &&
    row.grant_id === dto.grant_id &&
    row.signoff_ref === dto.signoff_ref &&
    sameProvenance(row, dto);
  if (dto.kind === 'CAPACITY') {
    same =
      same &&
      'capacity' in row &&
      row.programme_id === dto.programme_id &&
      row.period_id === dto.period_id &&
      row.capacity === dto.capacity;
  } else if (dto.kind === 'EXPIRY') {
    same =
      same &&
      !('policy_kind' in row) &&
      'deadline_policy_ref' in row &&
      row.deadline_policy_ref === dto.deadline_policy_ref;
  } else {
    same =
      same &&
      'policy_kind' in row &&
      row.policy_kind === dto.kind &&
      row.deadline_policy_ref === dto.deadline_policy_ref &&
      (dto.kind === 'OFFER_TERMS'
        ? row.terms_version === dto.terms_version
        : JSON.stringify(row.allowed_evidence_purposes) ===
          JSON.stringify(dto.allowed_evidence_purposes));
  }
  if (!same)
    throw new DomainException(
      ErrorCode.IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST,
      'Publication intent already has different content.',
    );
  return row;
}
