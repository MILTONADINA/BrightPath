import type {
  EvidenceActor,
  EvidenceCommand,
  EvidenceTx,
} from './lms-evidence-contract';
import {
  LmsEvidenceWriter,
  nextEvidenceVersion,
  requireEvidenceInput,
  evidenceRefused,
} from './lms-evidence-write.helper';

export interface DiscussionPolicyCommand extends EvidenceCommand {
  appealWindowDays: number;
  quarantineHidesDescendants: boolean;
}

/** Retained institution proposal provenance, not a caller's claim about its author. */
export interface LmsDiscussionPolicyProposalSource {
  resolve(
    tx: EvidenceTx,
    tenantId: string,
    organizationId: string,
    evidenceRef: string,
  ): Promise<{
    preparedBy: string;
    appealWindowDays: number;
    quarantineHidesDescendants: boolean;
  } | null>;
}
export const noDiscussionPolicyProposalSource: LmsDiscussionPolicyProposalSource =
  {
    resolve: () => Promise.resolve(null),
  };

/** J183 / feature 67 FR-003, FR-008: institution values, never defaults. */
export class LmsDiscussionPolicyLifecycleService {
  constructor(
    private readonly writer: LmsEvidenceWriter,
    private readonly proposals: LmsDiscussionPolicyProposalSource = noDiscussionPolicyProposalSource,
  ) {}

  async publish(actor: EvidenceActor, command: DiscussionPolicyCommand) {
    requireEvidenceInput(
      Number.isSafeInteger(command.appealWindowDays) &&
        command.appealWindowDays >= 0 &&
        command.appealWindowDays <= 2147483647 &&
        typeof command.quarantineHidesDescendants === 'boolean',
    );
    return this.writer.write('discussion', actor, command, async (tx) => {
      const proposal = await this.proposals.resolve(
        tx,
        actor.tenantId,
        command.organizationId,
        command.evidenceRef,
      );
      if (!proposal)
        evidenceRefused('LMS_DISCUSSION_POLICY_PROPOSAL_NOT_AVAILABLE');
      if (
        proposal.preparedBy !== command.preparedBy ||
        proposal.appealWindowDays !== command.appealWindowDays ||
        proposal.quarantineHidesDescendants !==
          command.quarantineHidesDescendants
      )
        evidenceRefused('LMS_DISCUSSION_POLICY_PROPOSAL_MISMATCH');
      const scope = {
        tenant_id: actor.tenantId,
        organization_id: command.organizationId,
      };
      const prior = await tx.lms_discussion_policy_versions.findFirst({
        where: scope,
        orderBy: { version: 'desc' },
        select: { id: true, version: true },
      });
      const receipt = nextEvidenceVersion(command.baseVersion, prior);
      const row = await tx.lms_discussion_policy_versions.create({
        data: {
          ...scope,
          operation_id: 'lms.discussion.policy.publish',
          version: receipt.version,
          appeal_window_days: command.appealWindowDays,
          quarantine_hides_descendants: command.quarantineHidesDescendants,
          signed_by: actor.personId,
          signed_at: new Date(),
        },
      });
      return { ...receipt, id: row.id };
    });
  }

  unavailable(kind: 'holds' | 'retention'): never {
    return evidenceRefused(
      kind === 'holds'
        ? 'LMS_DISCUSSION_HOLDS_NOT_AVAILABLE'
        : 'LMS_DISCUSSION_RETENTION_NOT_AVAILABLE',
    );
  }
}
