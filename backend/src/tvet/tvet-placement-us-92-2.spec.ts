import { ErrorCode } from '../common/errors/error-codes';
import {
  APPROVER,
  captureDenials,
  codeOf,
  evidenceRecord,
  expectTenantAndSchoolScoped,
  LEARNER,
  PLACEMENT,
  PROPOSER,
  SCOPE,
  services,
  TENANT,
  world,
} from './tvet-placement-adversarial.spec-helper';
import { PLACEMENT_EVIDENCE_CLASSES } from './tvet-placement-evidence.helper';

/**
 * US-92.2 (BP-BLUEPRINT-0618-001 / BP-BLUEPRINT-0618-AC-001): a conflict-checked,
 * idempotent placement approval. Independent test: approve from a stale base
 * version, then as the proposer, then retry a valid approval: the first two
 * are refused with typed codes and change nothing, the retry returns the same
 * decision. Real TvetAttachmentsService, mocked Prisma, tenant and school
 * scoped throughout.
 */
const caller = { organizationScope: SCOPE };
const input = (patch: Record<string, unknown> = {}) => ({
  intent_id: 'intent-us922-approve-01',
  base_version: 1,
  reason: 'Site and plan evidence reviewed against the current versions',
  ...patch,
});
const reviewedSnapshot = () =>
  Object.fromEntries([
    ...PLACEMENT_EVIDENCE_CLASSES.map((c) => [`site.${c}`, 1]),
    ...PLACEMENT_EVIDENCE_CLASSES.map((c) => [`plan.${c}`, 1]),
  ]);

const pendingWorld = () =>
  world({ status: 'pending', placementVersion: 1, started: false });

describe('US-92.2 conflict-checked, idempotent placement approval (BP-BLUEPRINT-0618-AC-001)', () => {
  let denials: ReturnType<typeof captureDenials>;
  beforeEach(() => {
    denials = captureDenials();
  });
  afterEach(() => denials.restore());

  it('independent test: stale base refused, proposer refused, valid retry returns the same decision', async () => {
    const w = pendingWorld();
    const { attachments } = services(w);

    // 1. The placement changed (v1 -> v2) after the approver loaded it.
    w.state.placement.placement_version = 2;
    expect(
      await codeOf(
        attachments.approveAttachment(
          PLACEMENT,
          TENANT,
          APPROVER,
          input({ intent_id: 'intent-stale' }),
          caller,
        ),
      ),
    ).toBe(ErrorCode.WORKFLOW_VERSION_STALE);
    expect(w.state.placement.status).toBe('pending');
    expect(w.state.approvals).toEqual([]);

    // 2. The proposer approves the current version: conflicted.
    expect(
      await codeOf(
        attachments.approveAttachment(
          PLACEMENT,
          TENANT,
          PROPOSER,
          input({ intent_id: 'intent-proposer', base_version: 2 }),
          caller,
        ),
      ),
    ).toBe(ErrorCode.PLACEMENT_ACTOR_CONFLICTED);
    expect(w.state.placement.status).toBe('pending');
    expect(w.state.approvals).toEqual([]);
    expect(w.audit.logAwait).not.toHaveBeenCalled();

    // 3. A valid approval, then the same request retried.
    const valid = input({ base_version: 2 });
    const first = await attachments.approveAttachment(
      PLACEMENT,
      TENANT,
      APPROVER,
      valid,
      caller,
    );
    const retry = await attachments.approveAttachment(
      PLACEMENT,
      TENANT,
      APPROVER,
      valid,
      caller,
    );

    expect(retry.approval.id).toBe(first.approval.id);
    expect(first.approval).toMatchObject({
      tenant_id: TENANT,
      placement_id: PLACEMENT,
      intent_id: valid.intent_id,
      base_version: 2,
      actor_id: APPROVER,
      reason: valid.reason,
    });
    expect(w.state.approvals).toHaveLength(1);
    expect(w.state.placement).toMatchObject({
      status: 'approved',
      placement_version: 3,
      approved_by: APPROVER,
    });
    const approvedWrites = (
      w.prisma.industry_attachments.updateMany.mock.calls as Array<
        [{ data?: { status?: string }; where?: unknown }]
      >
    ).filter(([a]) => a.data?.status === 'approved');
    expect(approvedWrites).toHaveLength(1);
    expect(approvedWrites[0][0].where).toMatchObject({
      tenant_id: TENANT,
      status: 'pending',
      placement_version: 2,
    });
    expect(w.audit.logAwait).toHaveBeenCalledTimes(1);
    expect(w.audit.logAwait).toHaveBeenCalledWith(
      expect.objectContaining({
        changes: expect.objectContaining({
          decision: 'approved',
          base_version: 2,
        }),
      }),
      expect.objectContaining({ tx: expect.anything() }),
    );
    expectTenantAndSchoolScoped(w);
  });

  it('the conflicted refusal is recorded through the denial log with no identifiers', async () => {
    const w = pendingWorld();
    const { attachments } = services(w);
    await expect(
      attachments.approveAttachment(
        PLACEMENT,
        TENANT,
        PROPOSER,
        input(),
        caller,
      ),
    ).rejects.toMatchObject({ code: ErrorCode.PLACEMENT_ACTOR_CONFLICTED });
    const line = denials
      .lines()
      .find((l) => l.includes(ErrorCode.PLACEMENT_ACTOR_CONFLICTED));
    expect(line).toBe(
      `placement authority denied operation=placement.approve code=${ErrorCode.PLACEMENT_ACTOR_CONFLICTED}`,
    );
    expect(line).not.toContain(PLACEMENT);
    expect(line).not.toContain(PROPOSER);
  });

  it('the learner and a declared conflicted actor are refused like the proposer', async () => {
    const w = pendingWorld();
    w.state.conflicts.push({
      tenant_id: TENANT,
      placement_id: PLACEMENT,
      declared_actor_id: 'conflicted-approver',
    });
    const { attachments } = services(w);
    for (const actor of [LEARNER, 'conflicted-approver']) {
      expect(
        await codeOf(
          attachments.approveAttachment(
            PLACEMENT,
            TENANT,
            actor,
            input(),
            caller,
          ),
        ),
      ).toBe(ErrorCode.PLACEMENT_ACTOR_CONFLICTED);
    }
    expect(w.state.placement.status).toBe('pending');
    expect(w.state.approvals).toEqual([]);
  });

  it('evidence changed after the approver reviewed it is refused as stale and changes nothing', async () => {
    const w = pendingWorld();
    w.state.evidence.push(evidenceRecord('site', 'insurance', { version: 2 }));
    const { attachments } = services(w);
    expect(
      await codeOf(
        attachments.approveAttachment(
          PLACEMENT,
          TENANT,
          APPROVER,
          input({ evidence_versions: reviewedSnapshot() }),
          caller,
        ),
      ),
    ).toBe(ErrorCode.PLACEMENT_EVIDENCE_STALE);
    expect(w.state.placement).toMatchObject({
      status: 'pending',
      placement_version: 1,
    });
    expect(w.state.approvals).toEqual([]);
  });

  it('two approvers on the same base version: one decision is recorded, the other is refused and writes nothing', async () => {
    const w = pendingWorld();
    const { attachments } = services(w);
    const results = await Promise.allSettled([
      attachments.approveAttachment(
        PLACEMENT,
        TENANT,
        APPROVER,
        input({ intent_id: 'intent-a' }),
        caller,
      ),
      attachments.approveAttachment(
        PLACEMENT,
        TENANT,
        'approver-2',
        input({ intent_id: 'intent-b' }),
        caller,
      ),
    ]);
    expect(results.filter((r) => r.status === 'fulfilled')).toHaveLength(1);
    const refused = results.find(
      (r) => r.status === 'rejected',
    ) as PromiseRejectedResult;
    // Read-before-commit gets the stale-version conflict; read-after-commit the not-pending conflict.
    expect([ErrorCode.WORKFLOW_VERSION_STALE, undefined]).toContain(
      (refused.reason as { code?: string }).code,
    );
    expect(w.state.approvals).toHaveLength(1);
    expect(w.state.placement.placement_version).toBe(2);
  });

  // US-92.2, FR-004: a known intent_id replays only an identical body (reason,
  // base version, approver, evidence binding); any difference is the
  // idempotency conflict and writes nothing.
  it('the same intent with a different body is the idempotency conflict, never a silent replay', async () => {
    const w = pendingWorld();
    const { attachments } = services(w);
    const first = await attachments.approveAttachment(
      PLACEMENT,
      TENANT,
      APPROVER,
      input(),
      caller,
    );
    for (const patch of [
      { reason: 'A different reason' },
      { base_version: 2 },
      { evidence_versions: { 'site.insurance': 9 } },
    ]) {
      expect(
        await codeOf(
          attachments.approveAttachment(
            PLACEMENT,
            TENANT,
            APPROVER,
            input(patch),
            caller,
          ),
        ),
      ).toBe('IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST');
    }
    expect(
      await codeOf(
        attachments.approveAttachment(
          PLACEMENT,
          TENANT,
          'approver-2',
          input(),
          caller,
        ),
      ),
    ).toBe('IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST');
    const replay = await attachments.approveAttachment(
      PLACEMENT,
      TENANT,
      APPROVER,
      input(),
      caller,
    );
    expect(replay.approval.id).toBe(first.approval.id);
    expect(w.state.approvals).toHaveLength(1);
    expect(w.state.placement.placement_version).toBe(2);
    expect(w.audit.logAwait).toHaveBeenCalledTimes(1);
    expectTenantAndSchoolScoped(w);
  });

  // US-92.2 Gherkin "nothing is written and the refusal is audited": a
  // stale-base refusal is written through logPlacementDenial like the
  // conflicted refusal, with no identifiers.
  it('a stale-base refusal is recorded through the denial log', async () => {
    const w = pendingWorld();
    w.state.placement.placement_version = 2;
    const { attachments } = services(w);
    await expect(
      attachments.approveAttachment(
        PLACEMENT,
        TENANT,
        APPROVER,
        input(),
        caller,
      ),
    ).rejects.toMatchObject({ code: ErrorCode.WORKFLOW_VERSION_STALE });
    expect(denials.lines()).toContain(
      `placement authority denied operation=placement.approve code=${ErrorCode.WORKFLOW_VERSION_STALE}`,
    );
    for (const line of denials.lines()) {
      expect(line).not.toContain(PLACEMENT);
      expect(line).not.toContain(APPROVER);
    }
    expect(w.state.placement.status).toBe('pending');
    expect(w.state.approvals).toEqual([]);
  });
});
