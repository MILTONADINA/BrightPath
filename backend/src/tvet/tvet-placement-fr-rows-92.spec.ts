import { ErrorCode } from '../common/errors/error-codes';
import {
  APPROVER,
  ASSIGN_OLD,
  NEW_SUPERVISOR,
  attestInput,
  captureDenials,
  codeOf,
  COORDINATOR,
  detailsOf,
  elapseFarPastPlannedEnd,
  ENTRY,
  evidenceRecord,
  expectNoCompletion,
  expectTenantAndSchoolScoped,
  INSTITUTION_ASSESSOR,
  INSTITUTION_FULL,
  learnerCtx,
  LEARNER,
  OUTCOME_AUTHORITY,
  outcomeInput,
  PAST,
  PLACEMENT,
  PROPOSER,
  SCOPE,
  services,
  SITE_ASSESSOR,
  SITE_FULL,
  staffCtx,
  SUPERVISOR,
  TENANT,
  world,
} from './tvet-placement-adversarial.spec-helper';
import { PLACEMENT_EVIDENCE_CLASSES } from './tvet-placement-evidence.helper';

/**
 * Row-addressed proofs for feature 92 FR-001..FR-012. Every test drives the
 * real services over the mocked Prisma boundary of the placement world.
 */
const caller = { organizationScope: SCOPE };
const approveInput = (patch: Record<string, unknown> = {}) => ({
  intent_id: 'intent-fr92-approve-01',
  base_version: 1,
  reason: 'Site and plan evidence reviewed against the current versions',
  ...patch,
});
const startInput = (intent = 'intent-fr92-start-01') => ({ intent_id: intent });
const pending = () =>
  world({ status: 'pending', placementVersion: 1, started: false });
const approved = () =>
  world({
    status: 'approved',
    placementVersion: 2,
    started: false,
    approved: true,
  });

describe('feature 92 FR-001..FR-012 row proofs', () => {
  let denials: ReturnType<typeof captureDenials>;
  beforeEach(() => {
    denials = captureDenials();
  });
  afterEach(() => {
    denials.restore();
    jest.useRealTimers();
  });

  it('BP-BLUEPRINT-0617-001 FR-001 requires every evidence class on site and plan only where the programme version requires a placement', async () => {
    const required = pending();
    required.state.evidence = [];
    const gaps = (
      await detailsOf(
        services(required).attachments.approveAttachment(
          PLACEMENT,
          TENANT,
          APPROVER,
          approveInput(),
          caller,
        ),
      )
    ).gaps as Array<{
      subject_kind: string;
      evidence_class: string;
      reason: string;
    }>;
    expect(gaps).toHaveLength(PLACEMENT_EVIDENCE_CLASSES.length * 2);
    for (const subject of ['site', 'plan']) {
      expect(
        gaps
          .filter((g) => g.subject_kind === subject)
          .map((g) => g.evidence_class)
          .sort(),
      ).toEqual([...PLACEMENT_EVIDENCE_CLASSES].sort());
    }
    expect(gaps.every((g) => g.reason === 'missing')).toBe(true);
    expect(required.state.placement.status).toBe('pending');
    expectTenantAndSchoolScoped(required);

    const notRequired = world({
      status: 'pending',
      placementVersion: 1,
      started: false,
      placementRequired: false,
    });
    notRequired.state.evidence = [];
    const res = await services(notRequired).attachments.approveAttachment(
      PLACEMENT,
      TENANT,
      APPROVER,
      approveInput(),
      caller,
    );
    expect(res.approval.evidence_versions).toEqual({});
    expect(notRequired.state.placement.status).toBe('approved');
  });

  it('BP-BLUEPRINT-0617-001 FR-002 an expired insurance record blocks approval and start as if absent, naming its owner, with no site flag substituting', async () => {
    const expired = (w: ReturnType<typeof pending>) => {
      w.state.evidence = w.state.evidence.map((r) =>
        r.subject_kind === 'site' && r.evidence_class === 'insurance'
          ? evidenceRecord('site', 'insurance', {
              version: 2,
              owner_user_id: null,
              owner_role: 'site_insurance_officer',
              valid_from: new Date('2020-01-01T00:00:00.000Z'),
              valid_until: PAST,
            })
          : r,
      );
    };
    const w = pending();
    expired(w);
    const expectedGap = {
      subject_kind: 'site',
      evidence_class: 'insurance',
      reason: 'expired',
      owner_user_id: null,
      owner_role: 'site_insurance_officer',
    };
    const a = await detailsOf(
      services(w).attachments.approveAttachment(
        PLACEMENT,
        TENANT,
        APPROVER,
        approveInput(),
        caller,
      ),
    );
    expect(a.gaps).toEqual([expectedGap]);
    expect(w.state.placement.status).toBe('pending');
    expect(w.state.approvals).toEqual([]);

    const s = approved();
    expired(s);
    const b = await detailsOf(
      services(s).attachments.startAttachment(
        PLACEMENT,
        TENANT,
        COORDINATOR,
        startInput(),
        caller,
      ),
    );
    expect(b.gaps).toEqual([expectedGap]);
    expect(s.state.starts).toEqual([]);
    expect(s.state.placement.under_review).toBe(true);
    expectTenantAndSchoolScoped(s);
  });

  it('BP-BLUEPRINT-0618-001 FR-003 approval is one versioned transition by a conflict-checked authority bound to base version and evidence versions', async () => {
    const w = pending();
    const { attachments } = services(w);
    expect(
      await codeOf(
        attachments.approveAttachment(
          PLACEMENT,
          TENANT,
          PROPOSER,
          approveInput(),
          caller,
        ),
      ),
    ).toBe(ErrorCode.PLACEMENT_ACTOR_CONFLICTED);
    expect(
      await codeOf(
        attachments.approveAttachment(
          PLACEMENT,
          TENANT,
          LEARNER,
          approveInput(),
          caller,
        ),
      ),
    ).toBe(ErrorCode.PLACEMENT_ACTOR_CONFLICTED);
    expect(w.state.placement.status).toBe('pending');

    const res = await attachments.approveAttachment(
      PLACEMENT,
      TENANT,
      APPROVER,
      approveInput(),
      caller,
    );
    expect(res.approval).toMatchObject({
      base_version: 1,
      actor_id: APPROVER,
      intent_id: 'intent-fr92-approve-01',
    });
    expect(Object.keys(res.approval.evidence_versions)).toHaveLength(
      PLACEMENT_EVIDENCE_CLASSES.length * 2,
    );
    expect(w.state.placement).toMatchObject({
      status: 'approved',
      placement_version: 2,
      approved_by: APPROVER,
    });
    const statusWrites = (
      w.prisma.industry_attachments.updateMany.mock.calls as Array<
        [{ data?: { status?: string }; where?: object }]
      >
    ).filter(([a]) => a.data?.status === 'approved');
    expect(statusWrites).toHaveLength(1);
    expect(statusWrites[0][0].where).toMatchObject({
      tenant_id: TENANT,
      status: 'pending',
      placement_version: 1,
    });
    expectTenantAndSchoolScoped(w);
  });

  it('BP-BLUEPRINT-0618-001 FR-004 a retried approval returns the original decision, stale or conflicted approvals change nothing and the decision is audited once', async () => {
    const w = pending();
    const { attachments } = services(w);
    const first = await attachments.approveAttachment(
      PLACEMENT,
      TENANT,
      APPROVER,
      approveInput(),
      caller,
    );
    const retry = await attachments.approveAttachment(
      PLACEMENT,
      TENANT,
      APPROVER,
      approveInput(),
      caller,
    );
    expect(retry.approval.id).toBe(first.approval.id);
    expect(w.state.approvals).toHaveLength(1);
    expect(w.audit.logAwait).toHaveBeenCalledTimes(1);
    expect(w.audit.logAwait).toHaveBeenCalledWith(
      expect.objectContaining({
        changes: expect.objectContaining({
          decision: 'approved',
          base_version: 1,
        }),
      }),
      expect.objectContaining({ tx: expect.anything() }),
    );

    const stale = pending();
    stale.state.placement.placement_version = 2;
    expect(
      await codeOf(
        services(stale).attachments.approveAttachment(
          PLACEMENT,
          TENANT,
          APPROVER,
          approveInput(),
          caller,
        ),
      ),
    ).toBe(ErrorCode.WORKFLOW_VERSION_STALE);
    const changed = pending();
    changed.state.evidence.push(
      evidenceRecord('site', 'insurance', { version: 2 }),
    );
    const snapshot = Object.fromEntries(
      PLACEMENT_EVIDENCE_CLASSES.flatMap((c) => [
        [`site.${c}`, 1],
        [`plan.${c}`, 1],
      ]),
    );
    expect(
      await codeOf(
        services(changed).attachments.approveAttachment(
          PLACEMENT,
          TENANT,
          APPROVER,
          approveInput({ evidence_versions: snapshot }),
          caller,
        ),
      ),
    ).toBe(ErrorCode.PLACEMENT_EVIDENCE_STALE);
    for (const x of [stale, changed]) {
      expect(x.state.approvals).toEqual([]);
      expect(x.state.placement.status).toBe('pending');
      expect(x.audit.logAwait).not.toHaveBeenCalled();
    }
    expect(denials.lines()).toContain(
      `placement authority denied operation=placement.approve code=${ErrorCode.WORKFLOW_VERSION_STALE}`,
    );
  });

  it('BP-BLUEPRINT-0619-001 FR-005 start revalidates authority then records one immutable start bound to the approved obligations; a lapsed approval is refused and put under review', async () => {
    const lapsed = approved();
    lapsed.state.evidence.push(
      evidenceRecord('site', 'safeguarding', {
        version: 2,
        valid_from: new Date('2020-01-01T00:00:00.000Z'),
        valid_until: PAST,
      }),
    );
    const { attachments } = services(lapsed);
    const details = await detailsOf(
      attachments.startAttachment(
        PLACEMENT,
        TENANT,
        COORDINATOR,
        startInput(),
        caller,
      ),
    );
    expect(details.gaps).toEqual([
      expect.objectContaining({
        evidence_class: 'safeguarding',
        reason: 'expired',
      }),
    ]);
    expect(lapsed.state.starts).toEqual([]);
    expect(lapsed.state.placement).toMatchObject({
      status: 'approved',
      under_review: true,
    });

    lapsed.state.evidence.push(
      evidenceRecord('site', 'safeguarding', { version: 3 }),
    );
    const row = await attachments.startAttachment(
      PLACEMENT,
      TENANT,
      COORDINATOR,
      startInput(),
      caller,
    );
    expect(row).toMatchObject({
      approval_id: 'approval-seed',
      obligations_version: 1,
      duration_days: 42,
      attendance_min_percent: 85,
      log_frequency_days: 7,
      min_evidence_items: 2,
      started_by: COORDINATOR,
    });
    expect(lapsed.state.placement).toMatchObject({
      status: 'ongoing',
      under_review: false,
    });
    expect(
      (
        await attachments.startAttachment(
          PLACEMENT,
          TENANT,
          COORDINATOR,
          startInput(),
          caller,
        )
      ).id,
    ).toBe(row.id);
    expect(lapsed.state.starts).toHaveLength(1);
    expectTenantAndSchoolScoped(lapsed);
  });

  it('BP-BLUEPRINT-0619-001 FR-006 duration comes from the approved plan: no default, cap or fallback and an unconfigured plan cannot start', async () => {
    for (const days of [1, 42, 365, 1000]) {
      const w = approved();
      w.state.obligations[0].duration_days = days;
      const row = await services(w).attachments.startAttachment(
        PLACEMENT,
        TENANT,
        COORDINATOR,
        startInput(),
        caller,
      );
      expect(row.duration_days).toBe(days);
    }
    const none = approved();
    none.state.obligations = [];
    expect(
      await codeOf(
        services(none).attachments.startAttachment(
          PLACEMENT,
          TENANT,
          COORDINATOR,
          startInput(),
          caller,
        ),
      ),
    ).toBe(ErrorCode.PLACEMENT_PLAN_UNCONFIGURED);
    expect(none.state.starts).toEqual([]);
  });

  it('BP-BLUEPRINT-0620-001 FR-007 attestations are attributable immutable records bound to the exact entry version, signer authority snapshot and content digest', async () => {
    const w = world();
    w.state.starts.forEach((s) => {
      s.min_evidence_items = 0;
    });
    const s = services(w);
    expect(
      await codeOf(
        s.learnerAttest.attest(
          ENTRY,
          learnerCtx(),
          attestInput(2, 'intent-fr7-wrong'),
        ),
      ),
    ).toBe(ErrorCode.PLACEMENT_ENTRY_VERSION_STALE);
    expect(w.state.attestations).toEqual([]);

    const sup = await s.supervision.attestAsSupervisor(
      ENTRY,
      staffCtx(SUPERVISOR),
      attestInput(1, 'intent-fr7-sup'),
    );
    expect(sup).toMatchObject({
      tenant_id: TENANT,
      entry_version: 1,
      signer_id: SUPERVISOR,
      kind: 'supervisor',
      signer_authority_snapshot: expect.objectContaining({
        assignment_id: expect.any(String),
      }),
    });
    expect(sup.content_digest).toMatch(/^[0-9a-f]{64}$/);
    expect(sup.signature).toBe('I confirm this exact entry version');
    const learner = await s.learnerAttest.attest(
      ENTRY,
      learnerCtx(),
      attestInput(1, 'intent-fr7-learner'),
    );
    expect(learner).toMatchObject({
      kind: 'learner',
      signer_id: LEARNER,
      entry_version: 1,
    });
    expect(learner.content_digest).toMatch(/^[0-9a-f]{64}$/);
    expect(w.state.attestations).toHaveLength(2);
    expectTenantAndSchoolScoped(w);

    // Server time: a client-supplied timestamp is never stored on the record
    // (server_received_at is a database default, which this mock cannot show).
    const v = world();
    v.state.starts.forEach((st) => {
      st.min_evidence_items = 0;
    });
    const forged = '1999-01-01T00:00:00.000Z';
    await services(v).learnerAttest.attest(ENTRY, learnerCtx(), {
      ...attestInput(1, 'intent-fr7-forged-time'),
      signed_at: forged,
      attested_at: forged,
      server_received_at: forged,
    } as ReturnType<typeof attestInput>);
    expect(v.state.attestations).toHaveLength(1);
    expect(JSON.stringify(v.state.attestations[0])).not.toContain(forged);
    expect(Object.keys(v.state.attestations[0])).not.toEqual(
      expect.arrayContaining(['signed_at']),
    );
    expect(v.state.attestations[0]).not.toHaveProperty('attested_at');
    expect(v.state.attestations[0]).not.toHaveProperty('server_received_at');
  });

  it('BP-BLUEPRINT-0620-001 FR-008 a quarantined photo is only a claim and cannot satisfy the plan minimum evidence', async () => {
    const w = world();
    const evidenceModel = w.prisma.placement_log_evidence as unknown as {
      count: jest.Mock;
    };
    w.state.starts.forEach((st) => {
      st.min_evidence_items = 2;
    });
    evidenceModel.count = jest.fn(
      async ({ where }: { where: { scan_state: string } }) =>
        w.state.logEvidence.filter((r) => r.scan_state === where.scan_state)
          .length,
    );
    const s = services(w);
    const stored = await s.logEvidence.attachEvidence(ENTRY, learnerCtx(), {
      intent_id: 'intent-fr8-photo',
      entry_version: 1,
      purpose: 'timestamped_photo',
      storage_path: `${TENANT}/placements/${PLACEMENT}/photo-1.jpg`,
    });
    expect(stored).toMatchObject({
      scan_state: 'quarantined',
      attached_by: LEARNER,
      entry_version: 1,
    });
    expect(
      await s.supervision.claimState(ENTRY, staffCtx(SUPERVISOR)),
    ).toMatchObject({
      claim_state: 'claimed',
      supervisor_attested: false,
    });
    const details = await detailsOf(
      s.supervision.attestAsSupervisor(
        ENTRY,
        staffCtx(SUPERVISOR),
        attestInput(1, 'intent-fr8-att'),
      ),
    );
    expect(details).toMatchObject({ required: 2, counted: 0 });
    expect(w.state.attestations).toEqual([]);
    expectNoCompletion(w);
  });

  it('BP-BLUEPRINT-0620-001 FR-009 a dispute never becomes approved by timeout and a suspended site stops new attestations with the human recovery route', async () => {
    const w = world();
    const s = services(w);
    await s.supervision.raiseDispute(ENTRY, staffCtx(SUPERVISOR), {
      entry_version: 1,
      intent_id: 'intent-fr9-dispute',
      reason: 'Hours do not match the site register',
    });
    elapseFarPastPlannedEnd();
    expect(
      await s.supervision.claimState(ENTRY, staffCtx(SUPERVISOR)),
    ).toMatchObject({ claim_state: 'disputed' });
    expect(
      await codeOf(
        s.learnerAttest.attest(
          ENTRY,
          learnerCtx(),
          attestInput(1, 'intent-fr9-a'),
        ),
      ),
    ).toBe(ErrorCode.PLACEMENT_ENTRY_DISPUTED);
    jest.useRealTimers();
    expect(w.state.attestations).toEqual([]);

    const u = world();
    const su = services(u);
    const { caseInput } =
      await import('./tvet-placement-adversarial.spec-helper');
    await su.cases.open(
      PLACEMENT,
      TENANT,
      COORDINATOR,
      caseInput('unsafe_placement', 3),
      SCOPE,
    );
    await expect(
      su.supervision.attestAsSupervisor(
        ENTRY,
        staffCtx(SUPERVISOR),
        attestInput(1, 'intent-fr9-b'),
      ),
    ).rejects.toMatchObject({
      code: ErrorCode.PLACEMENT_SITE_SUSPENDED,
      response: {
        details: { recovery: 'emergency_or_transfer_by_human_authority' },
      },
    });
    expect(u.state.attestations).toEqual([]);

    // Supervisor replacement: the old authority cannot attest any more and the
    // prior attestation stays attributable to the old assignment.
    const r = world();
    r.state.starts.forEach((st) => {
      st.min_evidence_items = 0;
    });
    const sr = services(r);
    await sr.supervision.attestAsSupervisor(
      ENTRY,
      staffCtx(SUPERVISOR),
      attestInput(1, 'intent-fr9-old-before'),
    );
    const before = JSON.stringify(r.state.attestations);
    await sr.supervision.assignSupervisor(
      PLACEMENT,
      TENANT,
      COORDINATOR,
      {
        intent_id: 'intent-fr9-replace',
        kind: 'staff' as const,
        staff_user_id: NEW_SUPERVISOR,
        replaces_assignment_id: ASSIGN_OLD,
        reason: 'Site supervisor left the employer',
      },
      SCOPE,
    );
    expect(
      await codeOf(
        sr.supervision.attestAsSupervisor(
          ENTRY,
          staffCtx(SUPERVISOR),
          attestInput(1, 'intent-fr9-old-after'),
        ),
      ),
    ).toBe(ErrorCode.PLACEMENT_SUPERVISOR_NOT_CURRENT);
    expect(JSON.stringify(r.state.attestations)).toBe(before);
    expect(r.state.attestations).toHaveLength(1);
    expect(r.state.attestations[0].signer_authority_snapshot).toMatchObject({
      assignment_id: ASSIGN_OLD,
    });
  });

  it('BP-BLUEPRINT-0621-001 FR-010 assessment follows the approved schema: a single 0-100 score is refused naming required components and roles', async () => {
    const w = world();
    const { assessment } = services(w);
    const single = {
      intent_id: 'intent-fr10-score',
      schema_version: 2,
      role: 'site_supervisor',
      outcomes: [{ component_key: 'overall_score', outcome: '78' }],
    };
    const details = await detailsOf(
      assessment.record(PLACEMENT, TENANT, SITE_ASSESSOR, single, SCOPE),
    );
    expect(details).toMatchObject({
      missing_components: [
        'practical_skill',
        'professional_conduct',
        'workplace_safety',
      ],
      unknown_components: ['overall_score'],
      required: expect.arrayContaining([
        {
          component_key: 'workplace_safety',
          required_roles: ['site_supervisor', 'institution_assessor'],
        },
      ]),
    });
    expect(w.state.components).toEqual([]);
    expectTenantAndSchoolScoped(w);
  });

  it('BP-BLUEPRINT-0621-001 FR-011 each required role is recorded as its own immutable component outcome and no average decides', async () => {
    const w = world();
    const { assessment, outcome } = services(w);
    await assessment.record(PLACEMENT, TENANT, SITE_ASSESSOR, SITE_FULL, SCOPE);
    await assessment.record(
      PLACEMENT,
      TENANT,
      INSTITUTION_ASSESSOR,
      {
        ...INSTITUTION_FULL,
        outcomes: [
          { component_key: 'workplace_safety', outcome: 'not_yet_competent' },
        ],
      },
      SCOPE,
    );
    expect(
      w.state.components.map((c) => [c.component_key, c.role, c.assessor_id]),
    ).toEqual([
      ['practical_skill', 'site_supervisor', SITE_ASSESSOR],
      ['professional_conduct', 'site_supervisor', SITE_ASSESSOR],
      ['workplace_safety', 'site_supervisor', SITE_ASSESSOR],
      ['workplace_safety', 'institution_assessor', INSTITUTION_ASSESSOR],
    ]);
    expect(
      await codeOf(
        assessment.record(
          PLACEMENT,
          TENANT,
          SITE_ASSESSOR,
          { ...INSTITUTION_FULL, intent_id: 'intent-fr11-same-person' },
          SCOPE,
        ),
      ),
    ).toBe(ErrorCode.PLACEMENT_ACTOR_CONFLICTED);
    const unmet = await detailsOf(
      outcome.record(
        PLACEMENT,
        TENANT,
        OUTCOME_AUTHORITY,
        outcomeInput('completed', 3),
        SCOPE,
      ),
    );
    expect(unmet.unmet).toEqual([
      {
        component_key: 'workplace_safety',
        role: 'institution_assessor',
        reason: 'not_passing',
      },
    ]);
    expectNoCompletion(w);
  });

  it('BP-BLUEPRINT-0622-001 FR-012 outcomes are idempotent versioned transitions: a date range ending assigns nothing and the rule derives completion', async () => {
    const w = world();
    const { assessment, outcome } = services(w);
    elapseFarPastPlannedEnd();
    expect(w.state.outcomes).toEqual([]);
    expectNoCompletion(w);
    jest.useRealTimers();

    const premature = await codeOf(
      outcome.record(
        PLACEMENT,
        TENANT,
        OUTCOME_AUTHORITY,
        outcomeInput('completed', 3),
        SCOPE,
      ),
    );
    expect(premature).toBe(ErrorCode.PLACEMENT_OUTCOME_RULE_UNMET);
    expectNoCompletion(w);

    await assessment.record(PLACEMENT, TENANT, SITE_ASSESSOR, SITE_FULL, SCOPE);
    await assessment.record(
      PLACEMENT,
      TENANT,
      INSTITUTION_ASSESSOR,
      INSTITUTION_FULL,
      SCOPE,
    );
    const first = await outcome.record(
      PLACEMENT,
      TENANT,
      OUTCOME_AUTHORITY,
      outcomeInput('completed', 3),
      SCOPE,
    );
    const replay = await outcome.record(
      PLACEMENT,
      TENANT,
      OUTCOME_AUTHORITY,
      outcomeInput('completed', 3),
      SCOPE,
    );
    expect(replay.id).toBe(first.id);
    expect(w.state.outcomes).toHaveLength(1);
    expect(first).toMatchObject({
      outcome_kind: 'completed',
      base_version: 3,
      rule_snapshot: expect.objectContaining({
        accreditor_ref: 'accreditor-rule-v2',
      }),
    });
    expect(first.reason).toBeTruthy();
    expect(first.operation_id ?? first.intent_id).toBeTruthy();
    expect(w.state.placement.placement_version).toBe(4);
    expectTenantAndSchoolScoped(w);
  });

  it('BP-BLUEPRINT-0622-001 FR-012 incomplete, suspended and terminated are idempotent reasoned transitions that need no completion rule', async () => {
    for (const kind of ['incomplete', 'suspended', 'terminated'] as const) {
      const w = world();
      const { outcome } = services(w);
      const first = await outcome.record(
        PLACEMENT,
        TENANT,
        OUTCOME_AUTHORITY,
        outcomeInput(kind, 3),
        SCOPE,
      );
      const replay = await outcome.record(
        PLACEMENT,
        TENANT,
        OUTCOME_AUTHORITY,
        outcomeInput(kind, 3),
        SCOPE,
      );
      expect(replay.id).toBe(first.id);
      expect(w.state.outcomes).toHaveLength(1);
      expect(first).toMatchObject({ outcome_kind: kind, base_version: 3 });
      expect(first.reason).toBeTruthy();
      expect(first.evidence_refs).toEqual([
        expect.objectContaining({ id: ENTRY }),
      ]);
      expectNoCompletion(w);
      expectTenantAndSchoolScoped(w);
    }
  });
});
