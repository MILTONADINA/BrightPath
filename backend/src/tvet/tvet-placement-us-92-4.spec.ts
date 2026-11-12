import { ErrorCode } from '../common/errors/error-codes';
import {
  ASSIGN_OLD,
  attestInput,
  captureDenials,
  caseInput,
  codeOf,
  COORDINATOR,
  elapseFarPastPlannedEnd,
  ENTRY,
  expectNoCompletion,
  expectTenantAndSchoolScoped,
  FOREIGN_SCOPE,
  learnerCtx,
  LEARNER,
  NEW_SUPERVISOR,
  PHOTO_PATH,
  PLACEMENT,
  SCOPE,
  services,
  staffCtx,
  SUPERVISOR,
  TENANT,
  world,
} from './tvet-placement-adversarial.spec-helper';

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
    const w = world();
    const s = services(w);

    // A timestamped photo is stored quarantined and attributed; it verifies nothing.
    const stored = await s.logEvidence.attachEvidence(ENTRY, learnerCtx(), photo);
    expect(stored).toMatchObject({
      tenant_id: TENANT,
      logbook_id: ENTRY,
      entry_version: 1,
      purpose: 'timestamped_photo',
      scan_state: 'quarantined',
      attached_by: LEARNER,
    });
    expect(w.state.attestations).toEqual([]);
    expect(await s.supervision.claimState(ENTRY, staffCtx(SUPERVISOR))).toMatchObject({
      claim_state: 'claimed',
      supervisor_attested: false,
      supervisor_attestation_pending: true,
    });

    // Attestation binds the exact version; any other version is refused.
    expect(await codeOf(s.learnerAttest.attest(ENTRY, learnerCtx(), attestInput(2, 'intent-wrong-version')))).toBe(
      ErrorCode.PLACEMENT_ENTRY_VERSION_STALE,
    );
    expect(w.state.attestations).toEqual([]);

    // Employer outage: recorded as a case; waiting changes no claim state.
    await s.cases.open(PLACEMENT, TENANT, COORDINATOR, caseInput('employer_outage', 3), SCOPE);
    elapseFarPastPlannedEnd();
    expect(await s.supervision.claimState(ENTRY, staffCtx(SUPERVISOR))).toMatchObject({
      claim_state: 'claimed',
      supervisor_attestation_pending: true,
    });
    jest.useRealTimers();

    // The supervisor of record attests the exact version before being replaced.
    const old = await s.supervision.attestAsSupervisor(ENTRY, staffCtx(SUPERVISOR), attestInput(1, 'intent-old-sup'));
    expect(old).toMatchObject({
      entry_version: 1,
      signer_id: SUPERVISOR,
      kind: 'supervisor',
      signer_authority_snapshot: expect.objectContaining({ assignment_id: ASSIGN_OLD }),
    });
    expect(old.content_digest).toMatch(/^[0-9a-f]{64}$/);

    // Replacement: the old authority loses the sign action, prior attribution stays.
    const replacement = await s.supervision.assignSupervisor(PLACEMENT, TENANT, COORDINATOR, replaceSupervisor, SCOPE);
    expect(replacement).toMatchObject({ staff_user_id: NEW_SUPERVISOR, replaces_id: ASSIGN_OLD });
    expect(
      await codeOf(s.supervision.attestAsSupervisor(ENTRY, staffCtx(SUPERVISOR), attestInput(1, 'intent-old-again'))),
    ).toBe(ErrorCode.PLACEMENT_SUPERVISOR_NOT_CURRENT);
    expect(denials.lines()).toContain(
      `placement authority denied operation=placement.attest.supervisor code=${ErrorCode.PLACEMENT_SUPERVISOR_NOT_CURRENT}`,
    );

    const current = await s.supervision.attestAsSupervisor(ENTRY, staffCtx(NEW_SUPERVISOR), attestInput(1, 'intent-new-sup'));
    expect(current.signer_authority_snapshot).toMatchObject({ assignment_id: replacement.id });
    expect(w.state.attestations.map((a) => [a.signer_id, a.signer_authority_snapshot.assignment_id])).toEqual([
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
    expect(await s.supervision.claimState(ENTRY, staffCtx(SUPERVISOR))).toMatchObject({ claim_state: 'disputed' });
    expect(await codeOf(s.learnerAttest.attest(ENTRY, learnerCtx(), attestInput(1)))).toBe(
      ErrorCode.PLACEMENT_ENTRY_DISPUTED,
    );
    expect(w.state.attestations).toEqual([]);
    expect(w.state.disputes[0].resolutions).toEqual([]);
    expectNoCompletion(w);
  });

  it('a terminated or suspended site stops every new attestation and names the human recovery route', async () => {
    const w = world();
    const s = services(w);
    await s.cases.open(PLACEMENT, TENANT, COORDINATOR, caseInput('unsafe_placement', 3), SCOPE);
    expect(w.state.placement.status).toBe('suspended');

    for (const attempt of [
      () => s.learnerAttest.attest(ENTRY, learnerCtx(), attestInput(1, 'intent-learner')),
      () => s.supervision.attestAsSupervisor(ENTRY, staffCtx(SUPERVISOR), attestInput(1, 'intent-sup')),
    ]) {
      await expect(attempt()).rejects.toMatchObject({
        code: ErrorCode.PLACEMENT_SITE_SUSPENDED,
        response: { details: { recovery: 'emergency_or_transfer_by_human_authority' } },
      });
    }
    expect(w.state.attestations).toEqual([]);
    expectNoCompletion(w);
  });

  it('a duplicate attestation by the same signer on the same version returns the stored row', async () => {
    const w = world();
    const s = services(w);
    const first = await s.learnerAttest.attest(ENTRY, learnerCtx(), attestInput(1, 'intent-a'));
    const second = await s.learnerAttest.attest(ENTRY, learnerCtx(), attestInput(1, 'intent-b'));
    const replay = await s.learnerAttest.attest(ENTRY, learnerCtx(), attestInput(1, 'intent-a'));
    expect(second.id).toBe(first.id);
    expect(replay.id).toBe(first.id);
    expect(w.state.attestations).toHaveLength(1);
  });

  it('only the learner of the placement attests as learner, and a foreign school sees no entry', async () => {
    const w = world();
    const s = services(w);
    expect(await codeOf(s.learnerAttest.attest(ENTRY, staffCtx(SUPERVISOR), attestInput(1)))).toBe('ForbiddenException');
    expect(
      await codeOf(s.learnerAttest.attest(ENTRY, learnerCtx({ userId: 'another-learner' }), attestInput(1))),
    ).toBe('ForbiddenException');
    expect(
      await codeOf(s.learnerAttest.attest(ENTRY, learnerCtx({ organizationScope: FOREIGN_SCOPE }), attestInput(1))),
    ).toBe('NotFoundException');
    expect(w.state.attestations).toEqual([]);
  });

  // FAILING-EXPECTATION (US-92.4 Gherkin "attestation requires the exact entry
  // version and the approved minimum evidence"; FR-008 "a wrong-purpose or
  // quarantined attachment MUST NOT satisfy minimum evidence"): no attestation
  // path compares the entry's conclusive evidence with the started plan's
  // min_evidence_items, so a supervisor can attest an entry whose only
  // evidence is one quarantined photo. Flip to `it` once it is enforced.
  it.failing('a supervisor cannot attest an entry whose only evidence is a quarantined photo below the plan minimum', async () => {
    const w = world();
    const s = services(w);
    await s.logEvidence.attachEvidence(ENTRY, learnerCtx(), photo);
    await expect(
      s.supervision.attestAsSupervisor(ENTRY, staffCtx(SUPERVISOR), attestInput(1)),
    ).rejects.toBeDefined();
    expect(w.state.attestations).toEqual([]);
  });
});
