import { sameLmsId } from '../lms-canonical-id';
import { lmsDatabaseNow } from '../lms-database-clock.helper';
import type {
  EvidenceActor,
  EvidenceCommand,
  EvidenceTx,
} from './lms-evidence-contract';
import {
  LmsEvidenceWriter,
  nextEvidenceVersion,
  evidenceRefused,
  requireEvidenceInput,
} from './lms-evidence-write.helper';

export interface CompletionCommand extends EvidenceCommand {
  courseId: string;
  moduleId: string;
  learnerId: string;
  outcomeRef: string;
  criterionVersion: string;
  sourceVersion: string;
}
export interface AuthoritativeCompletion {
  tenantId: string;
  organizationId: string;
  courseId: string;
  moduleId: string;
  learnerId: string;
  preparedBy: string;
  criterionVersion: string;
  sourceVersion: string;
  source: string;
  evaluatedAt: Date;
  state: 'complete' | 'revoked' | 'unknown';
}
/** Resolves a retained server outcome evaluated under the institution's published
 * criterion. Browser material_progress.completed is explicitly not this source.
 * Old evaluations stay on their original criterion; no automatic re-evaluation.
 */
export interface LmsCompletionOutcomeSource {
  resolve(
    tx: EvidenceTx,
    actor: EvidenceActor,
    command: CompletionCommand,
  ): Promise<AuthoritativeCompletion | null>;
}
export const noCompletionOutcomeSource: LmsCompletionOutcomeSource = {
  resolve: () => Promise.resolve(null),
};

export class LmsCompletionEvidenceLifecycleService {
  constructor(
    private readonly writer: LmsEvidenceWriter,
    private readonly outcomes: LmsCompletionOutcomeSource = noCompletionOutcomeSource,
  ) {}

  record(actor: EvidenceActor, command: CompletionCommand) {
    return this.writer.write('completion', actor, command, async (tx) => {
      if (sameLmsId(actor.personId, command.learnerId))
        evidenceRefused('LMS_EVIDENCE_SELF_APPROVAL');
      const source = await this.outcomes.resolve(tx, actor, command);
      if (!source) evidenceRefused('LMS_COMPLETION_CRITERION_NOT_AVAILABLE');
      const matches =
        source.tenantId === actor.tenantId &&
        source.organizationId === command.organizationId &&
        source.courseId === command.courseId &&
        source.moduleId === command.moduleId &&
        source.learnerId === command.learnerId &&
        source.preparedBy === command.preparedBy &&
        source.criterionVersion === command.criterionVersion &&
        source.sourceVersion === command.sourceVersion;
      if (!matches || source.state === 'unknown')
        evidenceRefused('LMS_COMPLETION_OUTCOME_NOT_AVAILABLE');
      requireEvidenceInput(
        source.source.trim().length > 0 &&
          source.source.length <= 40 &&
          source.criterionVersion.trim().length > 0 &&
          source.sourceVersion.trim().length > 0 &&
          Number.isFinite(source.evaluatedAt.getTime()) &&
          source.evaluatedAt.getTime() <= Date.now(),
      );
      const course = await tx.course_offerings.findFirst({
        where: {
          tenant_id: actor.tenantId,
          organization_id: command.organizationId,
          course_id: command.courseId,
          is_active: true,
        },
        select: { id: true },
      });
      const unit = await tx.course_units.findFirst({
        where: {
          tenant_id: actor.tenantId,
          course_id: command.courseId,
          id: command.moduleId,
          deleted_at: null,
        },
        select: { id: true },
      });
      if (!course || !unit)
        evidenceRefused('LMS_COMPLETION_OUTCOME_NOT_AVAILABLE');
      const scope = {
        tenant_id: actor.tenantId,
        organization_id: command.organizationId,
        course_id: command.courseId,
        module_id: command.moduleId,
        learner_id: command.learnerId,
      };
      const previous = await tx.lms_completion_evidence.findFirst({
        where: scope,
        orderBy: { evidence_version: 'desc' },
        select: { id: true, evidence_version: true },
      });
      const receipt = nextEvidenceVersion(
        command.baseVersion,
        previous && { id: previous.id, version: previous.evidence_version },
      );
      const row = await tx.lms_completion_evidence.create({
        data: {
          ...scope,
          operation_id: 'lms.completion.evidence.record',
          evidence_version: receipt.version,
          source: source.source,
          revoked_at: source.state === 'revoked' ? source.evaluatedAt : null,
          // Read after the approver check took the school lock.
          created_at: await lmsDatabaseNow(tx),
        },
      });
      return { ...receipt, id: row.id };
    });
  }
}
