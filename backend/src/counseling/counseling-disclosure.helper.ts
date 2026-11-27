import { createHash } from 'node:crypto';
import { Prisma } from '@prisma/client';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import {
  DecideDisclosureDto,
  DisclosureDecisionDto,
  DisclosureRequestDto,
  RequestDisclosureDto,
} from './dto/disclosure.dto';

/** The active counseling policy version (LB-08). Only these fields are read. */
export interface PolicyVersionRow {
  version: number;
  lawful_bases: string[];
  separation_of_duty_required: boolean;
}

export type PolicyDb = Pick<
  Prisma.TransactionClient,
  'counseling_policy_versions'
>;

/** The latest published policy version for the school, or null (LB-08). */
export function activePolicy(
  db: PolicyDb,
  tenantId: string,
  organizationId: string,
): Promise<PolicyVersionRow | null> {
  return db.counseling_policy_versions.findFirst({
    where: { tenant_id: tenantId, organization_id: organizationId },
    orderBy: { version: 'desc' },
    select: {
      version: true,
      lawful_bases: true,
      separation_of_duty_required: true,
    },
  });
}

/** Digest of the request content; a replay with other content is a conflict. */
export function disclosureRequestDigest(
  caseId: string,
  dto: RequestDisclosureDto,
): string {
  return createHash('sha256')
    .update(
      JSON.stringify([
        caseId,
        dto.reason ?? null,
        dto.recipient ?? null,
        dto.lawful_basis_code ?? null,
        dto.fields ?? null,
        dto.urgency ?? null,
        // Present only when named, so a request without a principal keeps the
        // digest it always had.
        ...(dto.recipient_principal_id ? [dto.recipient_principal_id] : []),
      ]),
    )
    .digest('hex');
}

export function decisionDigest(
  disclosureId: string,
  dto: DecideDisclosureDto,
): string {
  return createHash('sha256')
    .update(
      JSON.stringify([disclosureId, dto.decision, dto.policy_reason_code]),
    )
    .digest('hex');
}

/** The four recorded elements a request must carry (SC-004). */
export interface CompleteDisclosureRequest {
  reason: string;
  recipient: string;
  lawful_basis_code: string;
  fields: string[];
}

/**
 * Enforces that reason, recipient, lawful basis and exact fields are all present
 * and non-blank. An emergency urgency without a basis is incomplete too: the
 * label never stands in for a basis.
 */
export function completeRequest(
  dto: RequestDisclosureDto,
): CompleteDisclosureRequest {
  const reason = dto.reason?.trim();
  const recipient = dto.recipient?.trim();
  const basis = dto.lawful_basis_code;
  const fields = dto.fields ?? [];
  if (!reason || !recipient || !basis || fields.length === 0) {
    throw new DomainException(
      ErrorCode.COUNSELING_DISCLOSURE_INCOMPLETE,
      'A disclosure needs a reason, a recipient, a lawful basis and exact fields.',
    );
  }
  return { reason, recipient, lawful_basis_code: basis, fields };
}

export function policyAbsent(): DomainException {
  return new DomainException(
    ErrorCode.COUNSELING_POLICY_ABSENT,
    'No counseling policy is published for this school; the operation is disabled.',
  );
}

export function lawfulBasisUnlisted(): DomainException {
  return new DomainException(
    ErrorCode.COUNSELING_LAWFUL_BASIS_UNLISTED,
    'The lawful basis is not listed by the active counseling policy.',
  );
}

export function disclosureAlreadyDecided(): DomainException {
  return new DomainException(
    ErrorCode.COUNSELING_DISCLOSURE_ALREADY_DECIDED,
    'This disclosure was already decided and is immutable.',
  );
}

export function separationOfDutyViolated(): DomainException {
  return new DomainException(
    ErrorCode.COUNSELING_SEPARATION_OF_DUTY_VIOLATED,
    'The disclosure requester cannot also authorize it under the active policy.',
  );
}

/** Missing or foreign disclosure: the same existence-hiding 404 as a case. */
export function disclosureNotFound(): DomainException {
  return new DomainException(
    ErrorCode.COUNSELING_CASE_NOT_FOUND,
    'Counseling case not found.',
  );
}

export interface DisclosureRow {
  id: string;
  state: string;
  request_digest: string;
  decision_digest: string | null;
  decided_at: Date | null;
}

export function toRequestDto(row: {
  id: string;
  state: string;
}): DisclosureRequestDto {
  return { id: row.id, state: row.state };
}

export function toDecisionDto(row: DisclosureRow): DisclosureDecisionDto {
  return {
    id: row.id,
    state: row.state,
    decided_at: row.decided_at ? row.decided_at.toISOString() : null,
  };
}
