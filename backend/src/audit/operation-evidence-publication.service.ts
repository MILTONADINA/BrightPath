import {
  ConflictException,
  ForbiddenException,
  Inject,
  Injectable,
  Logger,
  Optional,
  UnprocessableEntityException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { withNaturalKeyLock } from '../common/natural-key-lock.helper';
import { idempotencyFingerprint } from '../common/idempotency-fingerprint.helper';
import { appendAuditFact } from './integrity/audit-fact-writer.helper';
import { artifactDigest } from './api-provider-observability.helper';
import {
  OPERATION_EVIDENCE_COLLECTORS,
  evidencePublicationUnavailable,
  evidenceLinkDigest,
  requireSomeCollector,
  validateEvidencePublication,
  type EvidenceCollectorActor,
  type OperationEvidenceCollectors,
  type OperationEvidencePublication,
} from './operation-evidence-publication.helper';

/** Restricted, non-activating pipeline writer. No tenant CRUD or manual complete
 * flag. A refused pipeline result is retained, then surfaced as a stable error.
 */
@Injectable()
export class OperationEvidencePublicationService {
  constructor(
    @Optional() private readonly prisma?: PrismaService,
    @Optional()
    @Inject(OPERATION_EVIDENCE_COLLECTORS)
    private readonly collectors?: OperationEvidenceCollectors,
  ) {}

  async record(
    actor?: EvidenceCollectorActor,
    command?: OperationEvidencePublication,
    now = new Date(),
  ) {
    const prisma = this.prisma;
    const collectors = this.collectors;
    if (!prisma || !collectors || !actor || !command)
      evidencePublicationUnavailable();
    validateEvidencePublication(command, now);
    if (artifactDigest(collectors.currentBinding()) !== command.artifactDigest)
      throw new UnprocessableEntityException({
        code: 'OPERATION_EVIDENCE_ARTIFACT_MISMATCH',
      });
    const digest = idempotencyFingerprint('operation-evidence-publication-v1', {
      actor,
      command,
    });
    const outcome = await withNaturalKeyLock(
      prisma,
      'operation-evidence-publication',
      [command.operationId, command.artifactDigest],
      async (tx) => {
        const scope = {
          tenant_id: actor.tenantId,
          organization_id: actor.schoolId,
        };
        await requireSomeCollector(
          collectors,
          actor.schoolId,
          actor.userId,
          tx,
        );
        const collector = await tx.profiles.findFirst({
          where: { ...scope, id: actor.userId },
          select: { id: true },
        });
        const producer = await tx.profiles.findFirst({
          where: { ...scope, id: command.producerId },
          select: { id: true },
        });
        if (
          actor.userId === command.producerId ||
          !collector ||
          !producer ||
          !(await collectors.isNamedApprover(
            actor.schoolId,
            'operation_evidence_collection',
            actor.userId,
            tx,
          ))
        ) {
          new Logger('OperationEvidencePublication').warn(
            'Evidence collection denied',
          );
          throw new ForbiddenException({
            code: 'OPERATION_EVIDENCE_COLLECTOR_REQUIRED',
          });
        }
        const prior = await tx.operation_evidence_publications.findFirst({
          where: { ...scope, id: command.id },
        });
        if (prior) {
          if (
            prior.request_digest !== digest ||
            prior.collector_id !== actor.userId
          )
            this.conflict();
          return { publication: prior, replayed: true };
        }
        // One artifact-bound slot, globally serialized; a different school's
        // collector cannot supersede it or compose a cross-school replacement.
        const owner = await tx.operation_evidence_links.findFirst({
          where: {
            operation_id: command.operationId,
            artifact_digest: command.artifactDigest,
            publication: { is: {} },
          },
          select: { publication: true },
        });
        if (
          owner &&
          (owner.publication?.tenant_id !== actor.tenantId ||
            owner.publication.organization_id !== actor.schoolId)
        )
          this.conflict();
        const current = await tx.operation_evidence_links.findFirst({
          where: {
            operation_id: command.operationId,
            link_kind: command.linkKind,
            evidence_kind: command.evidenceKind,
            artifact_digest: command.artifactDigest,
            publication: { is: { successor: { is: null } } },
          },
          select: { id: true, publication: true },
        });
        if (
          (current?.id ?? null) !== command.supersedesId ||
          (current &&
            (current.publication?.tenant_id !== actor.tenantId ||
              current.publication.organization_id !== actor.schoolId))
        )
          this.conflict();
        const result = await collectors.validateEvidence(tx, actor, command);
        const link = await tx.operation_evidence_links.create({
          data: {
            id: command.id,
            operation_id: command.operationId,
            link_kind: command.linkKind,
            evidence_kind: command.evidenceKind,
            declared_evidence_kinds: command.declaredEvidenceKinds,
            reference: command.reference,
            artifact_digest: command.artifactDigest,
            recorded_at: now,
          },
        });
        const publication = await tx.operation_evidence_publications.create({
          data: {
            ...scope,
            id: command.id,
            collector_id: actor.userId,
            producer_id: command.producerId,
            supersedes_id: command.supersedesId,
            result,
            reason_reference: command.reasonReference,
            provenance_reference: command.provenanceReference,
            link_digest: evidenceLinkDigest(link),
            effective_from: new Date(command.effectiveFrom),
            effective_to: new Date(command.effectiveTo),
            request_digest: digest,
          },
        });
        await appendAuditFact(tx, {
          tenantId: actor.tenantId,
          organizationId: actor.schoolId,
          principalType: 'USER',
          principalId: actor.userId,
          factClass: 'MUTATION',
          catalogueOperationId: 'operation_evidence.publish',
          intentId: command.id,
          decision: result === 'passed' ? 'ALLOWED' : 'DENIED',
          reasonCategory: `evidence_${result}`,
          targetRef: `operation_evidence:${command.id}`,
        });
        return { publication, replayed: false };
      },
    );
    if (outcome.publication.result !== 'passed')
      throw new UnprocessableEntityException({
        code:
          outcome.publication.result === 'failed'
            ? 'OPERATION_EVIDENCE_RESULT_FAILED'
            : 'OPERATION_EVIDENCE_RESULT_INVALID',
      });
    return outcome;
  }

  private conflict(): never {
    throw new ConflictException({ code: 'OPERATION_EVIDENCE_STALE_OR_REUSED' });
  }
}
