import type { Prisma } from '@prisma/client';
import type { SchoolSignupStore } from '../school-signup/school-signup.ports';
import { schoolInput } from '../school-signup/school-signup.spec-helper';
import { BffSessionStore } from '../auth/bff-session.store';
import { SignupSchoolHandoff } from './signup-school-handoff.helper';
import { bffFixture, sessionRow } from './signup-integration.spec-helper';
import { challengeId, subjectId } from '../auth/self-signup/signup.spec-helper';

const mockCreated = {
  signupId: 'signup-1',
  tenantId: 'tenant-1',
  rootOrganizationId: 'leaf-1',
  organizationId: 'leaf-1',
  schoolId: 'school-1',
  grantId: 'grant-1',
  duplicateReviewRequired: false,
  trialStartsAt: '2026-12-22T12:00:00Z',
  trialEndsAt: '2027-01-21T12:00:00Z',
};
const mockCreate = jest.fn();
let mockConnection: Prisma.TransactionClient | null = null;
jest.mock('../school-signup/school-signup.service', () => ({
  SchoolSignupService: jest
    .fn()
    .mockImplementation(
      (store: SchoolSignupStore<Prisma.TransactionClient>) => ({
        create: async (...args: unknown[]) => {
          mockCreate(...args);
          return store.transaction((tx) => {
            mockConnection = tx.connection;
            return Promise.resolve(mockCreated);
          });
        },
      }),
    ),
}));

describe('atomic pre-school to normal BFF handoff', () => {
  afterEach(() => jest.restoreAllMocks());
  function setup() {
    const f = bffFixture();
    f.query.mockResolvedValue([
      sessionRow({
        stage: 'school_details',
        challenge_id: challengeId,
        subject_id: subjectId,
      }),
    ]);
    const dbQuery = jest
      .fn()
      .mockResolvedValue([{ email: 'founder@example.test', id: 'intent-1' }]);
    const db = { $queryRaw: dbQuery, $transaction: jest.fn() };
    db.$transaction.mockImplementation((work) => work(db));
    const password = jest.fn().mockResolvedValue({
      accessToken: 'test-access-1',
      refreshToken: 'test-refresh-1',
    });
    const validateProviderAccessToken = jest
      .fn()
      .mockResolvedValue({ userId: subjectId, tenant_id: null });
    const revoke = jest.fn().mockResolvedValue(undefined);
    const offerAvailable = jest.fn().mockResolvedValue(true);
    const admission = { assertPractice: jest.fn() };
    const begin = jest
      .spyOn(BffSessionStore.prototype, 'beginLogin')
      .mockResolvedValue('login-attempt-1');
    const create = jest
      .spyOn(BffSessionStore.prototype, 'create')
      .mockResolvedValue({
        handle: f.handle,
        binding: {
          sessionId: sessionRow().id,
          userId: subjectId,
          tenantId: 'tenant-1',
          scope: 'tenant',
          generation: 0,
        },
      });
    const service = new SignupSchoolHandoff(
      db,
      f.sessions,
      f.crypto,
      { password, revoke },
      { validateProviderAccessToken },
      { open: jest.fn() },
      admission,
      { idleMs: 600_000, absoluteMs: 600_000 },
      offerAvailable,
    );
    return {
      ...f,
      revoke,
      offerAvailable,
      dbQuery,
      db,
      password,
      validateProviderAccessToken,
      admission,
      begin,
      create,
      handoff: service,
    };
  }
  it('binds server subject, exact password exchange and normal session to the same transaction as school creation', async () => {
    const f = setup();
    mockCreate.mockClear();
    const result = await f.handoff.open(
      f.handle,
      'test-password-1!',
      'idem-0001',
      schoolInput,
    );
    expect(result.result).toEqual(mockCreated);
    expect(f.password).toHaveBeenCalledWith(
      'founder@example.test',
      'test-password-1!',
      { userId: subjectId },
    );
    expect(f.validateProviderAccessToken).toHaveBeenCalledWith('test-access-1');
    expect(mockCreate).toHaveBeenCalledWith(
      subjectId,
      'idem-0001',
      schoolInput,
    );
    expect(mockConnection).toBe(f.db);
    expect(f.dbQuery.mock.calls[1][0].join('')).toContain('public.profiles');
    expect(f.dbQuery.mock.calls[2][0].join('')).toContain("stage='consumed'");
    expect(f.revoke).not.toHaveBeenCalled();
    expect(f.create).toHaveBeenCalledWith(
      'login-attempt-1',
      { userId: subjectId, tenantId: 'tenant-1', scope: 'tenant' },
      { accessToken: 'test-access-1', refreshToken: 'test-refresh-1' },
      expect.any(Date),
      expect.any(Date),
    );
    expect(f.admission.assertPractice).toHaveBeenCalledTimes(2);
  });
  it('refuses unconfirmed, missing-live-contact, swapped-principal, previous-tenant and stale-CAS custody before creating a normal session', async () => {
    const f = setup();
    f.query.mockResolvedValueOnce([sessionRow()]);
    await expect(
      f.handoff.open(f.handle, 'test-password-1!', 'idem-0001', schoolInput),
    ).rejects.toThrow('SCHOOL_SIGNUP_CONFIRMED_PERSON_REQUIRED');
    f.query.mockResolvedValueOnce([
      sessionRow({ stage: 'school_details', subject_id: null }),
    ]);
    await expect(
      f.handoff.open(f.handle, 'test-password-1!', 'idem-0001', schoolInput),
    ).rejects.toThrow('SCHOOL_SIGNUP_CONFIRMED_PERSON_REQUIRED');
    f.query.mockResolvedValue([
      sessionRow({ stage: 'school_details', subject_id: subjectId }),
    ]);
    f.query.mockClear();
    f.db.$queryRaw.mockResolvedValueOnce([]);
    await expect(
      f.handoff.open(f.handle, 'test-password-1!', 'idem-0001', schoolInput),
    ).rejects.toThrow('SCHOOL_SIGNUP_CONFIRMED_PERSON_REQUIRED');
    for (const principal of [
      { userId: 'other', tenant_id: null },
      { userId: subjectId, tenant_id: 'previous-tenant' },
    ]) {
      f.validateProviderAccessToken.mockResolvedValueOnce(principal);
      await expect(
        f.handoff.open(f.handle, 'test-password-1!', 'idem-0001', schoolInput),
      ).rejects.toThrow('SIGNUP_PRINCIPAL_CHANGED');
    }
    expect(f.db.$transaction).not.toHaveBeenCalled();
    // Both refused principals had a provider session: each is revoked.
    expect(f.revoke.mock.calls).toEqual([
      ['test-access-1', subjectId],
      ['test-access-1', subjectId],
    ]);
    f.db.$queryRaw
      .mockResolvedValueOnce([{ email: 'founder@example.test' }])
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([]);
    await expect(
      f.handoff.open(f.handle, 'test-password-1!', 'idem-0001', schoolInput),
    ).rejects.toThrow('SIGNUP_CUSTODY_CHANGED');
    expect(f.create).not.toHaveBeenCalled();
    expect(f.revoke).toHaveBeenCalledTimes(3);
  });
  it('refuses before the password step when no trial terms are published', async () => {
    const f = setup();
    f.offerAvailable.mockResolvedValue(false);
    await expect(
      f.handoff.open(f.handle, 'test-password-1!', 'idem-0001', schoolInput),
    ).rejects.toMatchObject({
      response: { code: 'SCHOOL_TRIAL_OFFER_UNAVAILABLE' },
    });
    expect(f.offerAvailable).toHaveBeenCalledWith(schoolInput.country_code);
    expect(f.password).not.toHaveBeenCalled();
    expect(f.db.$transaction).not.toHaveBeenCalled();
  });
  it('refuses a missing or malformed intent key before the password exchange or any write', async () => {
    const f = setup();
    for (const intent of ['', 'two words', 'x'.repeat(129)])
      await expect(
        f.handoff.open(f.handle, 'test-password-1!', intent, schoolInput),
      ).rejects.toThrow('SCHOOL_SIGNUP_INPUT_INVALID');
    expect(f.password).not.toHaveBeenCalled();
    expect(f.dbQuery).not.toHaveBeenCalled();
  });
  it('INV-AUTHZ-556 deletes the provider sessions when the provider will not revoke, keeping the refusal', async () => {
    const f = setup();
    const executeRaw = jest.fn().mockResolvedValue(1);
    f.revoke.mockRejectedValue(new Error('provider down'));
    f.validateProviderAccessToken.mockRejectedValue(new Error('token refused'));
    f.db.$transaction.mockImplementation((work) =>
      work({ $executeRaw: executeRaw }),
    );
    await expect(
      f.handoff.open(f.handle, 'test-password-1!', 'idem-0001', schoolInput),
    ).rejects.toThrow('token refused');
    expect(executeRaw).toHaveBeenCalledTimes(1);
    expect(executeRaw.mock.calls[0][0].text).toContain('auth.sessions');
    expect(executeRaw.mock.calls[0][0].values).toEqual([subjectId]);
    executeRaw.mockRejectedValue(new Error('database down'));
    await expect(
      f.handoff.open(f.handle, 'test-password-1!', 'idem-0001', schoolInput),
    ).rejects.toThrow('token refused');
  });
});
