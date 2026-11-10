import {
  AllOrNoneCourse,
  commitAllOrNone,
  commitRegistrationAgainstSnapshot,
  evaluateRegistrationPredicates,
  RegistrationSnapshot,
} from './tertiary-registration.helper';

/*
 * FR-004, FR-005, FR-008 (and US-88.3, US-88.5). BP-BLUEPRINT-0505-001,
 * BP-BLUEPRINT-0507-001, with their FRESH014 / FRESH015 scenarios.
 */

const versions = { catalogue: 5, achievement: 9, timetable: 2, membership: 4 };

const validSnapshot = (): RegistrationSnapshot => ({
  versions: { ...versions },
  authorityOk: true,
  membershipOk: true,
  windowOpen: true,
  prerequisitesMet: true,
  corequisitesMet: true,
  repeatAllowed: true,
  loads: [
    { kind: 'credit', limit: 24, requested: 6, current: 12 },
    { kind: 'contact', limit: 30, requested: 4, current: 10 },
  ],
  accommodation: { required: false, valid: false },
  timetableCollision: { present: false, authorised: false },
});

describe('FR-004 / US-88.3 each registration predicate refuses alone (BP-BLUEPRINT-0505-001)', () => {
  it('a valid snapshot has no failing predicate', () => {
    expect(evaluateRegistrationPredicates(validSnapshot())).toEqual([]);
  });

  it.each([
    ['authorityOk', 'authority'],
    ['membershipOk', 'membership'],
    ['windowOpen', 'window'],
    ['prerequisitesMet', 'prerequisite'],
    ['corequisitesMet', 'corequisite'],
    ['repeatAllowed', 'repeat'],
  ] as const)(
    'mutating %s alone refuses with %s and restoring it restores validity',
    (field, predicate) => {
      const bad = { ...validSnapshot(), [field]: false };
      expect(evaluateRegistrationPredicates(bad)).toEqual([predicate]);
      expect(evaluateRegistrationPredicates(validSnapshot())).toEqual([]);
    },
  );

  it('a credit load over the configured bound refuses, and a load within the bound passes', () => {
    const over = validSnapshot();
    over.loads = [{ kind: 'credit', limit: 24, requested: 8, current: 20 }];
    expect(evaluateRegistrationPredicates(over)).toEqual(['load']);
    const within = validSnapshot();
    within.loads = [{ kind: 'credit', limit: 24, requested: 4, current: 20 }];
    expect(evaluateRegistrationPredicates(within)).toEqual([]);
  });

  it('a load kind with no decided limit refuses instead of defaulting (LB-07)', () => {
    const undecided = validSnapshot();
    undecided.loads = [
      { kind: 'placement', limit: undefined, requested: 0, current: 0 },
    ];
    expect(evaluateRegistrationPredicates(undecided)).toEqual(['load']);
  });

  it('a required accommodation that is stale or unauthorised refuses', () => {
    const stale = {
      ...validSnapshot(),
      accommodation: { required: true, valid: false },
    };
    expect(evaluateRegistrationPredicates(stale)).toEqual(['accommodation']);
  });

  it('an unauthorised timetable collision refuses; an authorised one does not', () => {
    const unauthorised = {
      ...validSnapshot(),
      timetableCollision: { present: true, authorised: false },
    };
    expect(evaluateRegistrationPredicates(unauthorised)).toEqual([
      'timetable_collision',
    ]);
    const authorised = {
      ...validSnapshot(),
      timetableCollision: { present: true, authorised: true },
    };
    expect(evaluateRegistrationPredicates(authorised)).toEqual([]);
  });

  it('commit refuses before reservation when any predicate fails', () => {
    const out = commitRegistrationAgainstSnapshot({
      snapshot: { ...validSnapshot(), windowOpen: false },
      liveVersions: { ...versions },
      seatsRemaining: 3,
    });
    expect(out).toEqual({ status: 'refused', reason: 'window' });
  });
});

describe('FR-005 / US-88.3 last seat with two actors (BP-BLUEPRINT-0505-FRESH014-AC-002)', () => {
  it('one commit against one snapshot wins; the competing actor gets capacity_full', () => {
    const actorA = commitRegistrationAgainstSnapshot({
      snapshot: validSnapshot(),
      liveVersions: { ...versions },
      seatsRemaining: 1,
    });
    expect(actorA).toEqual({ status: 'committed' });
    const actorB = commitRegistrationAgainstSnapshot({
      snapshot: validSnapshot(),
      liveVersions: { ...versions },
      seatsRemaining: 0,
    });
    expect(actorB).toEqual({ status: 'refused', reason: 'capacity_full' });
  });

  it.each(['catalogue', 'achievement', 'timetable', 'membership'] as const)(
    'a %s version change between validation and commit refuses as version_changed',
    (key) => {
      const out = commitRegistrationAgainstSnapshot({
        snapshot: validSnapshot(),
        liveVersions: { ...versions, [key]: versions[key] + 1 },
        seatsRemaining: 2,
      });
      expect(out).toEqual({ status: 'refused', reason: 'version_changed' });
    },
  );

  it('a prerequisite correction while the last seat is held refuses without combining stale evidence (BP-BLUEPRINT-0505-AC-001)', () => {
    const out = commitRegistrationAgainstSnapshot({
      snapshot: validSnapshot(),
      liveVersions: { ...versions, achievement: versions.achievement + 1 },
      seatsRemaining: 1,
    });
    expect(out).toEqual({ status: 'refused', reason: 'version_changed' });
  });
});

describe('FR-008 / US-88.5 all-or-none intent (BP-BLUEPRINT-0507-001, FRESH015)', () => {
  const full: AllOrNoneCourse[] = [
    { offeringId: 'A', seatsRemaining: 2 },
    { offeringId: 'B', seatsRemaining: 1, feeObligationId: 'fee-B' },
    { offeringId: 'C', seatsRemaining: 0 },
  ];

  it('one full course returns capacity diagnostics and commits zero reservations or obligations', () => {
    const out = commitAllOrNone('intent-1', full, new Map());
    expect(out).toEqual({
      status: 'not_committed',
      intentId: 'intent-1',
      diagnostics: [
        { offeringId: 'A', reason: 'committed_nothing' },
        { offeringId: 'B', reason: 'committed_nothing' },
        { offeringId: 'C', reason: 'capacity_full' },
      ],
      reservations: [],
      obligations: [],
    });
  });

  it('after a seat is released a corrected intent commits all courses with their declared obligations', () => {
    const released: AllOrNoneCourse[] = full.map((c) =>
      c.offeringId === 'C' ? { ...c, seatsRemaining: 1 } : c,
    );
    const out = commitAllOrNone('intent-2', released, new Map());
    expect(out.status).toBe('committed');
    if (out.status === 'committed') {
      expect(out.reservations).toEqual([
        'res:intent-2:A',
        'res:intent-2:B',
        'res:intent-2:C',
      ]);
      expect(out.obligations).toEqual(['fee-B']);
    }
  });

  it('a lost response reconciles the same committed set without a second allocation', () => {
    const first = commitAllOrNone(
      'intent-3',
      full.map((c) => ({ ...c, seatsRemaining: 5 })),
      new Map(),
    );
    expect(first.status).toBe('committed');
    if (first.status !== 'committed') return;
    const replay = commitAllOrNone(
      'intent-3',
      full,
      new Map([
        [
          'intent-3',
          { reservations: first.reservations, obligations: first.obligations },
        ],
      ]),
    );
    expect(replay).toEqual({
      status: 'replayed',
      intentId: 'intent-3',
      reservations: first.reservations,
      obligations: first.obligations,
    });
  });
});
