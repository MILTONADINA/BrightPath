import { schoolSignupTrial } from './school-signup-trial.helper';
import { lifecycleRequestDigest } from '../tenancy-lifecycle/tenancy-lifecycle-intent.helper';
import {
  account,
  now,
  policy,
  scope,
} from '../tenancy-lifecycle/trial-lifecycle.spec-helper';

const email = 'founder@example.test';
const owner = { subjectId: 'founder-1', emailIdentity: email };
const input = {
  ...scope,
  signupId: 'signup-1',
  rootOrganizationId: 'root-1',
  organizationId: 'leaf-1',
  founderSubject: owner.subjectId,
  verifiedEmail: email,
  countryCode: 'KE',
  expectedStudentCount: 80,
  duplicateReviewRequired: false,
  operatorDecisionId: null,
};
function fixture() {
  const current = account({
    ownerId: owner.subjectId,
    ownerDigest: lifecycleRequestDigest('SAAS_TRIAL_OWNER', {
      identity: email,
    }),
  });
  const query = jest.fn().mockResolvedValue([]);
  const connection = { $queryRaw: query };
  const source = {
    verifiedOwner: jest.fn().mockResolvedValue(owner),
    policy: jest.fn().mockResolvedValue(policy),
  };
  const opening = jest.fn(() => source);
  const runtime = { assertPractice: jest.fn() };
  const trial = schoolSignupTrial(opening, runtime, { now: () => now });
  return { current, query, connection, source, opening, runtime, trial };
}

describe('founder / trial transaction integration (BP-SAAS-TRIAL-001)', () => {
  it('starts the real lifecycle on the supplied connection, with no nested transaction', async () => {
    const f = fixture();
    f.query
      .mockResolvedValueOnce([{ id: scope.tenantId }])
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([{ id: scope.tenantId }])
      .mockResolvedValueOnce([
        { id: policy.offerId, version: 1, trialDays: 30 },
      ])
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([f.current])
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([f.current]);
    await expect(f.trial.open(f.connection, input)).resolves.toEqual({
      startsAt: f.current.startsAt,
      endsAt: f.current.endsAt,
    });
    expect(f.opening).toHaveBeenCalledWith(f.connection);
    expect(f.source.verifiedOwner).toHaveBeenCalledWith(scope);
    expect(f.source.policy).toHaveBeenCalledWith(scope);
    const statements = f.query.mock.calls.map(([statement]) => statement.text);
    expect(statements).toHaveLength(9);
    expect(
      statements.filter((text: string) =>
        text.includes('INSERT INTO public.tenant_trials'),
      ),
    ).toHaveLength(1);
    expect(
      statements.filter((text: string) =>
        text.includes('INSERT INTO public.audit_logs'),
      ),
    ).toHaveLength(1);
    expect(
      statements.every((text: string) => !/\b(BEGIN|COMMIT)\b/.test(text)),
    ).toBe(true);
    for (const [statement] of f.query.mock.calls) {
      expect(statement.values).toEqual(
        expect.arrayContaining([scope.tenantId]),
      );
    }
  });

  it('replays the persisted window, rather than restarting the trial from the clock', async () => {
    const f = fixture();
    f.query
      .mockResolvedValueOnce([{ id: scope.tenantId }])
      .mockResolvedValueOnce([f.current])
      .mockResolvedValueOnce([f.current]);
    await expect(f.trial.open(f.connection, input)).resolves.toEqual({
      startsAt: f.current.startsAt,
      endsAt: f.current.endsAt,
    });
    expect(
      f.query.mock.calls.every(
        ([statement]) => !statement.text.includes('INSERT'),
      ),
    ).toBe(true);
  });

  it.each([
    null,
    { ...owner, subjectId: 'other-founder' },
    { ...owner, emailIdentity: 'other@example.test' },
  ])(
    'refuses missing or swapped independently verified founder before any trial SQL: %j',
    async (identity) => {
      const f = fixture();
      f.source.verifiedOwner.mockResolvedValue(identity);
      await expect(f.trial.open(f.connection, input)).rejects.toThrow(
        'SCHOOL_SIGNUP_CONFIRMED_PERSON_REQUIRED',
      );
      expect(f.query).not.toHaveBeenCalled();
      expect(f.source.policy).not.toHaveBeenCalled();
    },
  );

  it('propagates the release/practice refusal before looking up authority or SQL', async () => {
    const f = fixture();
    f.runtime.assertPractice.mockImplementation(() => {
      throw new Error('SCHOOL_SIGNUP_NOT_ADMITTED');
    });
    await expect(f.trial.open(f.connection, input)).rejects.toThrow(
      'SCHOOL_SIGNUP_NOT_ADMITTED',
    );
    expect(f.opening).not.toHaveBeenCalled();
    expect(f.query).not.toHaveBeenCalled();
  });

  it('does not invent an approved commercial policy when no binding exists', async () => {
    const f = fixture();
    f.source.policy.mockResolvedValue(null);
    await expect(f.trial.open(f.connection, input)).rejects.toThrow(
      'TRIAL_OPENING_UNAVAILABLE',
    );
    expect(f.query).not.toHaveBeenCalled();
  });

  it('refuses a lost account readback, so the school owner can roll back the entire transaction', async () => {
    const f = fixture();
    f.query
      .mockResolvedValueOnce([{ id: scope.tenantId }])
      .mockResolvedValueOnce([f.current])
      .mockResolvedValueOnce([]);
    await expect(f.trial.open(f.connection, input)).rejects.toThrow(
      'TRIAL_OPENING_UNAVAILABLE',
    );
  });
});
