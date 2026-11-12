import {
  applyRegistrationTransition,
  classifyRegistrationCoverage,
  REGISTRATION_COVERAGE_FAMILIES,
  RegistrationCoverageProposal,
  RegistrationMembership,
  RegistrationTransitionRequest,
} from './tertiary-registration.helper';

/*
 * FR-001 / US-88.1 (BP-BLUEPRINT-0503-001, BP-BLUEPRINT-0503-AC-001).
 * Registration policy is classified separately from timetable, attendance,
 * progression and examination. Approving registration never approves the
 * others, and a proposal without an independent mapping cannot claim coverage.
 */
describe('FR-001 / US-88.1 registration coverage classification (BP-BLUEPRINT-0503-001)', () => {
  const fullMappings: RegistrationCoverageProposal['mappings'] = {
    registration: true,
    timetable: true,
    attendance: true,
    progression: true,
    examination: true,
  };

  it('approving registration alone activates only registration and claims no other coverage', () => {
    const result = classifyRegistrationCoverage({
      approved: ['registration'],
      mappings: fullMappings,
      claims: [],
    });
    expect(result.registrationApproved).toBe(true);
    expect(result.activatedFamilies).toEqual(['registration']);
    expect(result.coverage.timetable).toBe('not_claimed');
    expect(result.coverage.attendance).toBe('not_claimed');
    expect(result.coverage.progression).toBe('not_claimed');
    expect(result.coverage.examination).toBe('not_claimed');
  });

  it('a proposal with the independent mapping removed cannot claim the omitted outcome', () => {
    const result = classifyRegistrationCoverage({
      approved: ['registration'],
      mappings: { ...fullMappings, examination: false },
      claims: ['registration', 'examination'],
    });
    expect(result.coverage.examination).toBe('refused_mapping_missing');
    expect(result.coverage.registration).toBe('covered');
  });

  it('a mapped claim is covered but is not activation without its own approval', () => {
    const result = classifyRegistrationCoverage({
      approved: ['registration'],
      mappings: fullMappings,
      claims: ['timetable'],
    });
    expect(result.coverage.timetable).toBe('covered');
    expect(result.activatedFamilies).toEqual(['registration']);
  });

  it('emits no effect for any family', () => {
    const result = classifyRegistrationCoverage({
      approved: [...REGISTRATION_COVERAGE_FAMILIES],
      mappings: fullMappings,
      claims: [...REGISTRATION_COVERAGE_FAMILIES],
    });
    expect(result.effects).toEqual([]);
  });
});

/*
 * FR-010 (add), FR-011 (correct), FR-012 (drop), FR-013 (swap), FR-014 (withdraw),
 * US-88.6 (BP-BLUEPRINT-0508-*-001). Each transition is idempotent, versioned,
 * refuses on wrong authority, stale base, closed window and concurrent capacity
 * change without partial effects, and keeps prior membership history.
 */
describe('FR-010 .. FR-014 / US-88.6 registration transitions (BP-BLUEPRINT-0508-*)', () => {
  const base = (): RegistrationMembership => ({
    learnerId: 'learner-1',
    version: 3,
    seats: [{ offeringId: 'off-A', status: 'enrolled', graded: false }],
    history: [],
  });

  const req = (
    over: Partial<RegistrationTransitionRequest> &
      Pick<RegistrationTransitionRequest, 'kind' | 'offeringId'>,
  ): RegistrationTransitionRequest => ({
    intentId: 'intent-1',
    actorId: 'learner-1',
    authorised: true,
    baseVersion: 3,
    windowOpen: true,
    capacityVersion: 7,
    liveCapacityVersion: 7,
    seatsRemaining: { 'off-B': 2, 'off-C': 0 },
    ...over,
  });

  const applied = (out: ReturnType<typeof applyRegistrationTransition>) => {
    if (out.status !== 'applied') {
      throw new Error(`expected applied, got ${JSON.stringify(out)}`);
    }
    return out;
  };

  describe('FR-010 add (BP-BLUEPRINT-0508-ADD-001)', () => {
    it('a valid add enrols the learner and keeps the prior membership and history', () => {
      const out = applied(
        applyRegistrationTransition(
          base(),
          req({ kind: 'add', offeringId: 'off-B' }),
        ),
      );
      expect(out.membership.seats.map((s) => [s.offeringId, s.status])).toEqual(
        [
          ['off-A', 'enrolled'],
          ['off-B', 'enrolled'],
        ],
      );
      expect(out.membership.version).toBe(4);
      expect(out.membership.history).toHaveLength(1);
    });

    it.each([
      ['wrong authority', { authorised: false }, 'wrong_authority'],
      ['stale base', { baseVersion: 2 }, 'stale_base'],
      ['closed window', { windowOpen: false }, 'window_closed'],
      [
        'concurrent capacity change',
        { liveCapacityVersion: 8 },
        'capacity_changed',
      ],
      ['full offering', { seatsRemaining: { 'off-B': 0 } }, 'capacity_full'],
    ] as const)(
      'refuses on %s without changing membership',
      (_name, over, reason) => {
        const before = base();
        const out = applyRegistrationTransition(
          before,
          req({ kind: 'add', offeringId: 'off-B', ...over }),
        );
        expect(out).toEqual({ status: 'refused', reason });
        expect(before.seats).toHaveLength(1);
      },
    );

    it('retry with the same intent returns the same transition identity', () => {
      const first = applied(
        applyRegistrationTransition(
          base(),
          req({ kind: 'add', offeringId: 'off-B' }),
        ),
      );
      const retry = applyRegistrationTransition(
        first.membership,
        req({ kind: 'add', offeringId: 'off-B', baseVersion: 4 }),
      );
      expect(retry.status).toBe('replayed');
      expect(retry.transitionId).toBe(first.transitionId);
    });
  });

  describe('FR-011 correct (BP-BLUEPRINT-0508-CORRECT-001)', () => {
    it('a valid correct replaces the held seat and keeps the prior seat as history', () => {
      const out = applied(
        applyRegistrationTransition(
          base(),
          req({
            kind: 'correct',
            offeringId: 'off-A',
            targetOfferingId: 'off-B',
          }),
        ),
      );
      expect(out.membership.seats.map((s) => [s.offeringId, s.status])).toEqual(
        [
          ['off-A', 'dropped'],
          ['off-B', 'enrolled'],
        ],
      );
    });

    it.each([
      ['wrong authority', { authorised: false }, 'wrong_authority'],
      ['stale base', { baseVersion: 2 }, 'stale_base'],
      ['closed window', { windowOpen: false }, 'window_closed'],
      [
        'concurrent capacity change',
        { liveCapacityVersion: 8 },
        'capacity_changed',
      ],
      ['target full', { seatsRemaining: { 'off-B': 0 } }, 'capacity_full'],
    ] as const)('refuses on %s', (_name, over, reason) => {
      const out = applyRegistrationTransition(
        base(),
        req({
          kind: 'correct',
          offeringId: 'off-A',
          targetOfferingId: 'off-B',
          ...over,
        }),
      );
      expect(out).toEqual({ status: 'refused', reason });
    });

    it('refuses a correct with no distinct target', () => {
      const out = applyRegistrationTransition(
        base(),
        req({
          kind: 'correct',
          offeringId: 'off-A',
          targetOfferingId: 'off-A',
        }),
      );
      expect(out).toEqual({ status: 'refused', reason: 'invalid_target' });
    });
  });

  describe('FR-012 drop (BP-BLUEPRINT-0508-DROP-001)', () => {
    it('a valid drop marks the seat dropped and keeps the row', () => {
      const out = applied(
        applyRegistrationTransition(
          base(),
          req({ kind: 'drop', offeringId: 'off-A' }),
        ),
      );
      expect(out.membership.seats).toEqual([
        { offeringId: 'off-A', status: 'dropped', graded: false },
      ]);
      expect(out.membership.history[0].kind).toBe('drop');
    });

    it.each([
      ['wrong authority', { authorised: false }, 'wrong_authority'],
      ['stale base', { baseVersion: 2 }, 'stale_base'],
      ['closed window', { windowOpen: false }, 'window_closed'],
      [
        'concurrent capacity change',
        { liveCapacityVersion: 8 },
        'capacity_changed',
      ],
    ] as const)('refuses on %s', (_name, over, reason) => {
      const out = applyRegistrationTransition(
        base(),
        req({ kind: 'drop', offeringId: 'off-A', ...over }),
      );
      expect(out).toEqual({ status: 'refused', reason });
    });

    it('refuses to drop a seat the learner does not hold', () => {
      const out = applyRegistrationTransition(
        base(),
        req({ kind: 'drop', offeringId: 'off-B' }),
      );
      expect(out).toEqual({ status: 'refused', reason: 'seat_not_held' });
    });
  });

  describe('FR-013 swap (BP-BLUEPRINT-0508-SWAP-001)', () => {
    it('a valid swap applies both changes atomically: one seat dropped, one enrolled', () => {
      const out = applied(
        applyRegistrationTransition(
          base(),
          req({ kind: 'swap', offeringId: 'off-A', targetOfferingId: 'off-B' }),
        ),
      );
      const held = out.membership.seats.filter((s) => s.status === 'enrolled');
      expect(held.map((s) => s.offeringId)).toEqual(['off-B']);
      expect(out.membership.history).toHaveLength(1);
    });

    it.each([
      ['wrong authority', { authorised: false }, 'wrong_authority'],
      ['stale base', { baseVersion: 2 }, 'stale_base'],
      ['closed window', { windowOpen: false }, 'window_closed'],
      [
        'concurrent capacity change',
        { liveCapacityVersion: 8 },
        'capacity_changed',
      ],
      ['target full', { seatsRemaining: { 'off-B': 0 } }, 'capacity_full'],
    ] as const)(
      'refuses on %s with no partial effect',
      (_name, over, reason) => {
        const before = base();
        const out = applyRegistrationTransition(
          before,
          req({
            kind: 'swap',
            offeringId: 'off-A',
            targetOfferingId: 'off-B',
            ...over,
          }),
        );
        expect(out).toEqual({ status: 'refused', reason });
        expect(before.seats).toEqual([
          { offeringId: 'off-A', status: 'enrolled', graded: false },
        ]);
      },
    );
  });

  describe('FR-014 withdraw (BP-BLUEPRINT-0508-WITHDRAW-001)', () => {
    it('a valid withdraw keeps the row as withdrawn and never erases it', () => {
      const out = applied(
        applyRegistrationTransition(
          base(),
          req({ kind: 'withdraw', offeringId: 'off-A' }),
        ),
      );
      expect(out.membership.seats).toEqual([
        { offeringId: 'off-A', status: 'withdrawn', graded: false },
      ]);
    });

    it.each([
      ['wrong authority', { authorised: false }, 'wrong_authority'],
      ['stale base', { baseVersion: 2 }, 'stale_base'],
      ['closed window', { windowOpen: false }, 'window_closed'],
      [
        'concurrent capacity change',
        { liveCapacityVersion: 8 },
        'capacity_changed',
      ],
    ] as const)('refuses on %s', (_name, over, reason) => {
      const out = applyRegistrationTransition(
        base(),
        req({ kind: 'withdraw', offeringId: 'off-A', ...over }),
      );
      expect(out).toEqual({ status: 'refused', reason });
    });
  });

  describe('US-88.6 retry identity', () => {
    it('a retry with the same intent replays the same transition identity', () => {
      const drop = applied(
        applyRegistrationTransition(
          base(),
          req({ kind: 'drop', offeringId: 'off-A', intentId: 'i1' }),
        ),
      );
      const retry = applyRegistrationTransition(
        drop.membership,
        req({ kind: 'drop', offeringId: 'off-A', intentId: 'i1' }),
      );
      expect(retry).toEqual({
        status: 'replayed',
        transitionId: drop.transitionId,
        membership: drop.membership,
      });
    });

    it('the same intent under a different kind gets a different transition identity', () => {
      const drop = applied(
        applyRegistrationTransition(
          base(),
          req({ kind: 'drop', offeringId: 'off-A', intentId: 'i1' }),
        ),
      );
      const withdraw = applied(
        applyRegistrationTransition(
          base(),
          req({ kind: 'withdraw', offeringId: 'off-A', intentId: 'i1' }),
        ),
      );
      expect(withdraw.transitionId).not.toBe(drop.transitionId);
    });
  });
});
