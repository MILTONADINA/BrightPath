import { LMS_APPROVER_FAMILIES } from '../lms-approver-families';
import {
  HttpException,
  HttpStatus,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { writeAuditWithFact } from '../../audit/integrity/audit-legacy-with-fact.helper';
import { idempotencyFingerprint } from '../../common/idempotency-fingerprint.helper';
import type { PrismaService } from '../../prisma/prisma.service';
import { sameLmsId } from '../lms-canonical-id';
import {
  LMS_EVIDENCE_OPERATIONS,
  noLmsEvidenceAuthority,
  type EvidenceActor,
  type EvidenceCommand,
  type EvidenceFamily,
  type EvidenceReceipt,
  type EvidenceTx,
  type LmsEvidenceAuthority,
} from './lms-evidence-contract';

const logger = new Logger('LmsGovernedEvidence');

function evidenceNotFound(): never {
  logger.warn('lms_evidence_scope_denied');
  throw new NotFoundException();
}

export function evidenceRefused(code: string): never {
  logger.warn(`lms_evidence_refused code=${code}`);
  throw new HttpException(
    {
      code,
      message: 'Not available.',
      recovery:
        code === 'LMS_EVIDENCE_APPROVER_REQUIRED'
          ? 'Invite and name a different institution approver.'
          : 'Review the institution policy and retained evidence before retrying.',
    },
    HttpStatus.CONFLICT,
  );
}

export function requireEvidenceInput(valid: boolean): void {
  if (!valid) evidenceRefused('LMS_EVIDENCE_INPUT_INVALID');
}

function receiptFrom(value: Prisma.JsonValue): EvidenceReceipt {
  if (
    value &&
    typeof value === 'object' &&
    !Array.isArray(value) &&
    typeof value.id === 'string' &&
    typeof value.version === 'number' &&
    (value.supersedesId === null || typeof value.supersedesId === 'string')
  ) {
    return {
      id: value.id,
      version: value.version,
      supersedesId: value.supersedesId,
    };
  }
  return evidenceRefused('LMS_EVIDENCE_RECEIPT_INVALID');
}

/** Content-policy signing mechanics, extended with A2 and default-refused admission.
 * Receipts use the existing atomic audit store; no parallel policy platform or
 * schema rewrite. The tenant lock also serializes audit appends and intent replay.
 */
export class LmsEvidenceWriter {
  constructor(
    private readonly prisma: Pick<PrismaService, '$transaction'>,
    private readonly authority: LmsEvidenceAuthority = noLmsEvidenceAuthority,
  ) {}

  async write<T extends EvidenceCommand>(
    family: EvidenceFamily,
    actor: EvidenceActor,
    command: T,
    effect: (tx: EvidenceTx) => Promise<EvidenceReceipt>,
    lockScope?: string,
  ): Promise<EvidenceReceipt> {
    const operation = LMS_EVIDENCE_OPERATIONS[family];
    if (!actor.organizationIds.includes(command.organizationId))
      evidenceNotFound();
    requireEvidenceInput(
      Number.isSafeInteger(command.baseVersion) &&
        command.baseVersion >= 0 &&
        command.reason.trim().length > 0 &&
        command.reason.length <= 500 &&
        command.evidenceRef.trim().length > 0 &&
        command.evidenceRef.length <= 128 &&
        /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
          command.intentId,
        ),
    );
    if (sameLmsId(actor.personId, command.preparedBy))
      evidenceRefused('LMS_EVIDENCE_SELF_APPROVAL');
    if (
      !(await this.authority.isOperationAdmitted(
        operation,
        actor,
        command.organizationId,
      ))
    ) {
      evidenceRefused('LMS_EVIDENCE_OPERATION_NOT_AVAILABLE');
    }
    const digest = idempotencyFingerprint(operation, {
      actor: actor.personId,
      command,
    });
    return this.prisma.$transaction(async (tx) => {
      // A global measurement stream also needs its own lock across tenant issuers.
      if (lockScope)
        await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${lockScope}, 0))`;
      const school = await tx.organizations.findFirst({
        where: {
          tenant_id: actor.tenantId,
          id: command.organizationId,
          type: 'school',
          is_active: true,
          archived_at: null,
        },
        select: { id: true },
      });
      if (!school) evidenceNotFound();
      const preparer = await tx.profiles.findFirst({
        where: {
          tenant_id: actor.tenantId,
          id: command.preparedBy,
          status: 'active',
          archived_at: null,
        },
        select: { id: true },
      });
      if (!preparer) evidenceNotFound();
      // The grant issuer takes school -> audit locks. Revalidate in that order
      // on this connection, never pool-read approval after taking the audit lock.
      if (
        !(await this.authority.isNamedApprover(
          command.organizationId,
          LMS_APPROVER_FAMILIES[family],
          actor.personId,
          actor.tenantId,
          tx,
        ))
      )
        evidenceRefused('LMS_EVIDENCE_APPROVER_REQUIRED');
      const auditScope = `audit_facts:${actor.tenantId}`;
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${auditScope}, 0))`;
      const prior = await tx.audit_logs.findFirst({
        where: {
          tenant_id: actor.tenantId,
          school_id: command.organizationId,
          action: operation,
          resource_type: 'LmsGovernedEvidence',
          resource_id: command.intentId,
        },
        select: { changes: true },
      });
      if (prior) {
        const changes = prior.changes;
        if (
          !changes ||
          typeof changes !== 'object' ||
          Array.isArray(changes) ||
          changes.request_digest !== digest
        )
          evidenceRefused('LMS_EVIDENCE_INTENT_CONFLICT');
        return receiptFrom(changes.receipt ?? null);
      }
      const receipt = await effect(tx);
      await writeAuditWithFact(tx, {
        data: {
          tenant_id: actor.tenantId,
          school_id: command.organizationId,
          user_id: actor.personId,
          action: operation,
          resource_type: 'LmsGovernedEvidence',
          resource_id: command.intentId,
          status: 'success',
          changes: {
            request_digest: digest,
            reason: command.reason,
            evidence_ref: command.evidenceRef,
            prepared_by: command.preparedBy,
            effective_from: new Date().toISOString(),
            effective_until: null,
            receipt: { ...receipt },
            // The approved source/version is immutable in this effect-defining request.
            request: JSON.parse(
              JSON.stringify(command),
            ) as Prisma.InputJsonValue,
          },
        },
      });
      return receipt;
    });
  }
}

export function nextEvidenceVersion(
  baseVersion: number,
  previous: { id: string; version: number } | null,
): EvidenceReceipt {
  if ((previous?.version ?? 0) !== baseVersion)
    evidenceRefused('LMS_EVIDENCE_VERSION_STALE');
  return {
    id: '',
    version: baseVersion + 1,
    supersedesId: previous?.id ?? null,
  };
}
