import { ErrorCode } from '../../common/errors/error-codes';
import type {
  PolicyActor,
  PolicyDeps,
  PolicyEvidence,
} from './governed-policy.ports';
import {
  admitted,
  appendReceipt,
  deny,
  listReceipts,
  requireIndependentApprover,
  scopeOf,
  unavailable,
  type PolicyPage,
} from './governed-policy-helper';
import { assertPublishWindow } from './policy-window-helper';
import {
  closeReplacedDisclosureRows,
  disclosureValues,
  storedDisclosureValues,
  type DisclosureValues,
} from './directory-disclosure-helper';
import { receiptValues } from './governed-policy-stored';

const FAMILY = 'alumni.directory_disclosure';

/** J137: the school supplies the cohort value; nothing is seeded or defaulted. */
export class AlumniDirectoryDisclosureService {
  constructor(private readonly deps: PolicyDeps) {}

  async propose(actor: PolicyActor, input: PolicyEvidence & DisclosureValues) {
    await admitted(this.deps, actor, `${FAMILY}.propose`);
    if (!(await this.deps.ports.canPreparePolicy(actor, FAMILY)))
      await deny(this.deps, actor, 'ALUMNI_POLICY_PREPARER_REQUIRED');
    const payload = disclosureValues(input);
    return appendReceipt(
      this.deps,
      actor,
      {
        ...input,
        stream: `directory-draft:${input.intentId}`,
        operation: 'DIRECTORY_PROPOSE',
        expectedVersion: 0,
        subjectId: actor.userId,
        payload: { ...payload },
      },
      () => Promise.resolve(null),
    );
  }

  async publish(
    actor: PolicyActor,
    input: PolicyEvidence & { proposalId: string; expectedVersion: number },
    now = new Date(),
  ) {
    await admitted(this.deps, actor, `${FAMILY}.publish`);
    const scope = scopeOf(actor);
    const draft =
      await this.deps.prisma.alumni_governed_policy_receipts.findFirst({
        where: {
          ...scope,
          id: input.proposalId,
          operation: 'DIRECTORY_PROPOSE',
        },
      });
    if (!draft) return deny(this.deps, actor, ErrorCode.RESOURCE_NOT_FOUND);
    await requireIndependentApprover(this.deps, actor, draft, FAMILY);
    const values = storedDisclosureValues(receiptValues(draft));
    return appendReceipt(
      this.deps,
      actor,
      {
        ...input,
        stream: 'directory',
        operation: 'DIRECTORY_PUBLISH',
        subjectId: draft.actor_id,
        payload: { ...values, proposalId: draft.id },
      },
      async (tx, previous) => {
        assertPublishWindow(values, previous, now);
        const from = new Date(values.effectiveFrom);
        if (!(await closeReplacedDisclosureRows(tx, scope, from)))
          unavailable('ALUMNI_DIRECTORY_POLICY_LEGACY_RECONCILIATION_REQUIRED');
        const row = await tx.alumni_directory_disclosure_policies.create({
          data: {
            ...scope,
            min_cohort: values.minCohort,
            mode: values.mode,
            version: input.expectedVersion + 1,
            effective_from: from,
            effective_to: values.effectiveUntil
              ? new Date(values.effectiveUntil)
              : null,
          },
        });
        return row.id;
      },
      FAMILY,
    );
  }

  async list(actor: PolicyActor, page: PolicyPage) {
    await admitted(this.deps, actor, `${FAMILY}.read`);
    return listReceipts(
      this.deps,
      actor,
      FAMILY,
      ['DIRECTORY_PROPOSE', 'DIRECTORY_PUBLISH'],
      page,
    );
  }
}
