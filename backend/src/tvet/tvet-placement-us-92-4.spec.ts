import { ErrorCode } from '../common/errors/error-codes';
import {
  ASSIGN_OLD,
  attestInput,
  captureDenials,
  caseInput,
  codeOf,
  detailsOf,
  COORDINATOR,
  elapseFarPastPlannedEnd,
  ENTRY,
  expectNoCompletion,
  expectTenantAndSchoolScoped,
  FOREIGN_SCOPE,
  learnerCtx,
  LEARNER,
  NEW_SUPERVISOR,
  ORG,
  PHOTO_PATH,
  PLACEMENT,
  SCOPE,
  services,
  staffCtx,
  SUPERVISOR,
  TENANT,
  world,
  World,
} from './tvet-placement-adversarial.spec-helper';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Row = Record<string, any>;

/** Primitive and `in` predicates, as the evidence count sends them. */
function evidenceMatches(row: Row, where: Row = {}): boolean {
  return Object.entries(where).every(([key, value]) => {
    if (value === undefined) return true;
    if (value !== null && typeof value === 'object' && 'in' in value) {
      return (value.in as unknown[]).includes(row[key]);
    }
    return row[key] === value;
  });
}

/**
 * The world with the started plan's minimum evidence recorded at start
 * (placement_starts.min_evidence_items) and a count over log evidence.
 */
function evidenceWorld(minEvidenceItems: number | null = 2): World {
  const w = world();
  w.state.starts.forEach((start) => {
    start.min_evidence_items = minEvidenceItems;
  });
  const model = w.prisma.placement_log_evidence as unknown as Row;
  model.count = jest.fn(
    async ({ where }: Row = {}) =>
      w.state.logEvidence.filter((r) => evidenceMatches(r, where)).length,
  );
  return w;
}

/**
 * An evidence item already released from quarantine. Release belongs to the
 * files profile (OWNER-FILE-001), so the world seeds the released state.
 */
function seedEvidence(w: World, patch: Row = {}): Row {
  const row = {
    id: `released-${w.state.logEvidence.length + 1}`,
    tenant_id: TENANT,
    organization_id: ORG,
    logbook_id: ENTRY,
    entry_version: 1,
    purpose: 'document',
    storage_path: `${TENANT}/placements/${PLACEMENT}/doc-${w.state.logEvidence.length + 1}.pdf`,
    scan_state: 'released',
    attached_by: LEARNER,
    intent_id: `intent-released-${w.state.logEvidence.length + 1}`,
    ...patch,
  };
  w.state.logEvidence.push(row);
  return row;
}

/**
 * US-92.4 (BP-BLUEPRINT-0620-001 / BP-BLUEPRINT-0620-AC-001,
 * BP-BLUEPRINT-0623-FRESH021-AC-002): attributable, versioned log
 * attestations. Independent test: a timestamped photo as the only evidence is
 * stored as an attributable unverified claim; attestation requires the exact
 * entry version; during an employer outage entries stay pending; replacing
 * the supervisor stops old-authority attestations. Real log-evidence,
 * attestation, supervision and case services over a mocked Prisma.
 */
const photo = {
  intent_id: 'intent-us924-photo-01',
  entry_version: 1,
  purpose: 'timestamped_photo',
  storage_path: PHOTO_PATH,
};
const replaceSupervisor = {
  intent_id: 'intent-us924-replace-01',
  kind: 'staff' as const,
  staff_user_id: NEW_SUPERVISOR,
  replaces_assignment_id: ASSIGN_OLD,
  reason: 'Site supervisor left the employer',
};

describe('US-92.4 attributable, versioned log attestations (BP-BLUEPRINT-0620-AC-001)', () => {
  let denials: ReturnType<typeof captureDenials>;
  beforeEach(() => {
    denials = captureDenials();
  });
  afterEach(() => {
    denials.restore();
    jest.useRealTimers();
  });

  it('independent test: photo-only claim, exact-version attestation, outage keeps it pending, replacement stops old authority', async () => {
    const w = evidenceWorld(2);
    const s = services(w);

    // A timestamped photo is stored quarantined and attributed; it verifies nothing.
    const stored = await s.logEvidence.attachEvidence(
      ENTRY,
      learnerCtx(),
      photo,
    );
    expect(stored).toMatchObject({
      tenant_id: TENANT,
      logbook_id: ENTRY,
      entry_version: 1,
      purpose: 'timestamped_photo',
      scan_state: 'quarantined',
      attached_by: LEARNER,
    });
    expect(w.state.attestations).toEqual([]);
    expect(
      await s.supervision.claimState(ENTRY, staffCtx(SUPERVISOR)),
    ).toMatchObject({
      claim_state: 'claimed',
      supervisor_attested: false,
      supervisor_attestation_pending: true,
    });

    // Attestation binds the exact version; any other version is refused.
    expect(
      await codeOf(
        s.learnerAttest.attest(
          ENTRY,
          learnerCtx(),
          attestInput(2, 'intent-wrong-version'),
        ),
      ),
    ).toBe(ErrorCode.PLACEMENT_ENTRY_VERSION_STALE);
    expect(w.state.attestations).toEqual([]);

    // Employer outage: recorded as a case; waiting changes no claim state.
    await s.cases.open(
      PLACEMENT,
      TENANT,
      COORDINATOR,
      caseInput('employer_outage', 3),
      SCOPE,
    );
    elapseFarPastPlannedEnd();
    expect(
      await s.supervision.claimState(ENTRY, staffCtx(SUPERVISOR)),
    ).toMatchObject({
      claim_state: 'claimed',
      supervisor_attestation_pending: true,
    });
    jest.useRealTimers();

    // The quarantined photo proves nothing: below the plan minimum, nothing is written.
    expect(
      await codeOf(
        s.supervision.attestAsSupervisor(
          ENTRY,
          staffCtx(SUPERVISOR),
          attestInput(1, 'intent-photo-only'),
        ),
      ),
    ).toBe(ErrorCode.PLACEMENT_EVIDENCE_MISSING);
    expect(w.state.attestations).toEqual([]);

    // Two released, purpose-bound items on this exact version meet the minimum.
    seedEvidence(w);
    seedEvidence(w, { purpose: 'timestamped_photo' });

    // The supervisor of record attests the exact version before being replaced.
    const old = await s.supervision.attestAsSupervisor(
      ENTRY,
      staffCtx(SUPERVISOR),
      attestInput(1, 'intent-old-sup'),
    );
    expect(old).toMatchObject({
      entry_version: 1,
      signer_id: SUPERVISOR,
      kind: 'supervisor',
      signer_authority_snapshot: expect.objectContaining({
        assignment_id: ASSIGN_OLD,
      }),
    });
    expect(old.content_digest).toMatch(/^[0-9a-f]{64}$/);

    // Replacement: the old authority loses the sign action, prior attribution stays.
    const replacement = await s.supervision.assignSupervisor(
      PLACEMENT,
      TENANT,
      COORDINATOR,
      replaceSupervisor,
      SCOPE,
    );
    expect(replacement).toMatchObject({
      staff_user_id: NEW_SUPERVISOR,
      replaces_id: ASSIGN_OLD,
    });
    expect(
      await codeOf(
        s.supervision.attestAsSupervisor(
          ENTRY,
          staffCtx(SUPERVISOR),
          attestInput(1, 'intent-old-again'),
        ),
      ),
    ).toBe(ErrorCode.PLACEMENT_SUPERVISOR_NOT_CURRENT);
    expect(denials.lines()).toContain(
      `placement authority denied operation=placement.attest.supervisor code=${ErrorCode.PLACEMENT_SUPERVISOR_NOT_CURRENT}`,
    );

    const current = await s.supervision.attestAsSupervisor(
      ENTRY,
      staffCtx(NEW_SUPERVISOR),
      attestInput(1, 'intent-new-sup'),
    );
    expect(current.signer_authority_snapshot).toMatchObject({
      assignment_id: replacement.id,
    });
    expect(
      w.state.attestations.map((a) => [
        a.signer_id,
        a.signer_authority_snapshot.assignment_id,
      ]),
    ).toEqual([
      [SUPERVISOR, ASSIGN_OLD],
      [NEW_SUPERVISOR, replacement.id],
    ]);
    expectNoCompletion(w);
    expectTenantAndSchoolScoped(w);
  });

  it('a disputed attestation stays disputed however much time passes and blocks attestation', async () => {
    const w = world();
    const s = services(w);
    await s.supervision.raiseDispute(ENTRY, staffCtx(SUPERVISOR), {
      entry_version: 1,
      intent_id: 'intent-us924-dispute-01',
      reason: 'Hours do not match the site register',
    });
    elapseFarPastPlannedEnd();
    expect(
      await s.supervision.claimState(ENTRY, staffCtx(SUPERVISOR)),
    ).toMatchObject({ claim_state: 'disputed' });
    expect(
      await codeOf(s.learnerAttest.attest(ENTRY, learnerCtx(), attestInput(1))),
    ).toBe(ErrorCode.PLACEMENT_ENTRY_DISPUTED);
    expect(w.state.attestations).toEqual([]);
    expect(w.state.disputes[0].resolutions).toEqual([]);
    expectNoCompletion(w);
  });

  it('a terminated or suspended site stops every new attestation and names the human recovery route', async () => {
    const w = world();
    const s = services(w);
    await s.cases.open(
      PLACEMENT,
      TENANT,
      COORDINATOR,
      caseInput('unsafe_placement', 3),
      SCOPE,
    );
    expect(w.state.placement.status).toBe('suspended');

    for (const attempt of [
      () =>
        s.learnerAttest.attest(
          ENTRY,
          learnerCtx(),
          attestInput(1, 'intent-learner'),
        ),
      () =>
        s.supervision.attestAsSupervisor(
          ENTRY,
          staffCtx(SUPERVISOR),
          attestInput(1, 'intent-sup'),
        ),
    ]) {
      await expect(attempt()).rejects.toMatchObject({
        code: ErrorCode.PLACEMENT_SITE_SUSPENDED,
        response: {
          details: { recovery: 'emergency_or_transfer_by_human_authority' },
        },
      });
    }
    expect(w.state.attestations).toEqual([]);
    expectNoCompletion(w);
  });

  it('a duplicate attestation by the same signer on the same version returns the stored row', async () => {
    const w = evidenceWorld(2);
    seedEvidence(w);
    seedEvidence(w);
    const s = services(w);
    const first = await s.learnerAttest.attest(
      ENTRY,
      learnerCtx(),
      attestInput(1, 'intent-a'),
    );
    const second = await s.learnerAttest.attest(
      ENTRY,
      learnerCtx(),
      attestInput(1, 'intent-b'),
    );
    const replay = await s.learnerAttest.attest(
      ENTRY,
      learnerCtx(),
      attestInput(1, 'intent-a'),
    );
    expect(second.id).toBe(first.id);
    expect(replay.id).toBe(first.id);
    expect(w.state.attestations).toHaveLength(1);
  });

  it('only the learner of the placement attests as learner, and a foreign school sees no entry', async () => {
    const w = world();
    const s = services(w);
    expect(
      await codeOf(
        s.learnerAttest.attest(ENTRY, staffCtx(SUPERVISOR), attestInput(1)),
      ),
    ).toBe('ForbiddenException');
    expect(
      await codeOf(
        s.learnerAttest.attest(
          ENTRY,
          learnerCtx({ userId: 'another-learner' }),
          attestInput(1),
        ),
      ),
    ).toBe('ForbiddenException');
    expect(
      await codeOf(
        s.learnerAttest.attest(
          ENTRY,
          learnerCtx({ organizationScope: FOREIGN_SCOPE }),
          attestInput(1),
        ),
      ),
    ).toBe('NotFoundException');
    expect(w.state.attestations).toEqual([]);
  });

  // US-92.4 Gherkin "attestation requires the exact entry version and the
  // approved minimum evidence"; FR-008 "a wrong-purpose or quarantined
  // attachment MUST NOT satisfy minimum evidence".
  it('a supervisor cannot attest an entry whose only evidence is a quarantined photo below the plan minimum', async () => {
    const w = evidenceWorld(2);
    const s = services(w);
    await s.logEvidence.attachEvidence(ENTRY, learnerCtx(), photo);
    await expect(
      s.supervision.attestAsSupervisor(
        ENTRY,
        staffCtx(SUPERVISOR),
        attestInput(1),
      ),
    ).rejects.toMatchObject({
      code: ErrorCode.PLACEMENT_EVIDENCE_MISSING,
      response: { details: { required: 2, counted: 0 } },
    });
    expect(w.state.attestations).toEqual([]);
    expect(w.audit.logAwait).not.toHaveBeenCalledWith(
      expect.objectContaining({ resourceType: 'placement_log_attestation' }),
      expect.anything(),
    );
    expect(denials.lines()).toContain(
      `placement authority denied operation=placement.attest.supervisor code=${ErrorCode.PLACEMENT_EVIDENCE_MISSING}`,
    );
  });

  it('the learner attestation is held to the same minimum', async () => {
    const w = evidenceWorld(1);
    const s = services(w);
    await s.logEvidence.attachEvidence(ENTRY, learnerCtx(), photo);
    expect(
      await codeOf(s.learnerAttest.attest(ENTRY, learnerCtx(), attestInput(1))),
    ).toBe(ErrorCode.PLACEMENT_EVIDENCE_MISSING);
    expect(denials.lines()).toContain(
      `placement authority denied operation=placement.attest.learner code=${ErrorCode.PLACEMENT_EVIDENCE_MISSING}`,
    );
    expect(w.state.attestations).toEqual([]);
  });

  it('quarantined, wrong-purpose, other-version and foreign-school items never count toward the minimum', async () => {
    const w = evidenceWorld(2);
    seedEvidence(w, { scan_state: 'quarantined' });
    seedEvidence(w, { purpose: 'selfie' });
    seedEvidence(w, { entry_version: 2 });
    seedEvidence(w, { organization_id: 'org-2' });
    seedEvidence(w, { logbook_id: 'another-entry' });
    seedEvidence(w);
    const s = services(w);
    expect(
      await detailsOf(
        s.supervision.attestAsSupervisor(
          ENTRY,
          staffCtx(SUPERVISOR),
          attestInput(1),
        ),
      ),
    ).toEqual({ required: 2, counted: 1 });
    expect(w.state.attestations).toEqual([]);

    const countWhere = (w.prisma.placement_log_evidence as unknown as Row).count
      .mock.calls[0][0].where;
    expect(countWhere).toEqual({
      tenant_id: TENANT,
      organization_id: ORG,
      logbook_id: ENTRY,
      entry_version: 1,
      scan_state: 'released',
      purpose: { in: ['timestamped_photo', 'document'] },
    });

    seedEvidence(w, { purpose: 'timestamped_photo' });
    const row = await s.supervision.attestAsSupervisor(
      ENTRY,
      staffCtx(SUPERVISOR),
      attestInput(1),
    );
    expect(row).toMatchObject({
      kind: 'supervisor',
      entry_version: 1,
      signer_id: SUPERVISOR,
    });
    expect(w.state.attestations).toHaveLength(1);
  });

  it('the minimum is the one recorded at start, not a later published obligation', async () => {
    const w = evidenceWorld(1);
    w.state.obligations[0].min_evidence_items = 5;
    seedEvidence(w);
    const s = services(w);
    const row = await s.learnerAttest.attest(
      ENTRY,
      learnerCtx(),
      attestInput(1),
    );
    expect(row).toMatchObject({ kind: 'learner', entry_version: 1 });
  });

  it('a plan minimum of zero permits attestation without evidence', async () => {
    const w = evidenceWorld(0);
    const s = services(w);
    const row = await s.learnerAttest.attest(
      ENTRY,
      learnerCtx(),
      attestInput(1),
    );
    expect(row).toMatchObject({ kind: 'learner', entry_version: 1 });
    expect(
      (w.prisma.placement_log_evidence as unknown as Row).count,
    ).not.toHaveBeenCalled();
  });

  it('no recorded start, or a start without a minimum, denies attestation by default', async () => {
    const unstarted = evidenceWorld(2);
    unstarted.state.starts = [];
    seedEvidence(unstarted);
    seedEvidence(unstarted);
    expect(
      await codeOf(
        services(unstarted).supervision.attestAsSupervisor(
          ENTRY,
          staffCtx(SUPERVISOR),
          attestInput(1),
        ),
      ),
    ).toBe(ErrorCode.PLACEMENT_PLAN_UNCONFIGURED);
    expect(unstarted.state.attestations).toEqual([]);

    const unset = evidenceWorld(null);
    seedEvidence(unset);
    expect(
      await codeOf(
        services(unset).learnerAttest.attest(
          ENTRY,
          learnerCtx(),
          attestInput(1),
        ),
      ),
    ).toBe(ErrorCode.PLACEMENT_PLAN_UNCONFIGURED);
    expect(unset.state.attestations).toEqual([]);
    expect(denials.lines()).toContain(
      `placement authority denied operation=placement.attest.learner code=${ErrorCode.PLACEMENT_PLAN_UNCONFIGURED}`,
    );
  });

  it('a stored attestation replays by intent even when evidence later falls below the minimum', async () => {
    const w = evidenceWorld(1);
    seedEvidence(w);
    const s = services(w);
    const first = await s.learnerAttest.attest(
      ENTRY,
      learnerCtx(),
      attestInput(1, 'intent-replay'),
    );
    w.state.logEvidence = [];
    const replay = await s.learnerAttest.attest(
      ENTRY,
      learnerCtx(),
      attestInput(1, 'intent-replay'),
    );
    expect(replay.id).toBe(first.id);
    expect(w.state.attestations).toHaveLength(1);
  });
});
