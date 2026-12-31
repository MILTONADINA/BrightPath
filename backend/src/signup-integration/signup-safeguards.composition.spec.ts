import { SignupBudgetsService } from '../signup-safeguards/signup-budgets.service';
import { SignupContinuationService } from '../signup-safeguards/signup-continuation.service';
import { SignupProgressService } from '../signup-safeguards/signup-progress.service';
import { SignupTrialService } from '../signup-safeguards/signup-trial.service';
import {
  createSignupSafeguards,
  refusingSignupOperator,
  signupIdentities,
  signupSafeguardDigest,
} from './signup-safeguards.composition';
import { signupTrialOffers } from './signup-published-trial-offer.helper';

const person = { subjectId: 'subject-1', email: ' Founder@Example.test ' };
const school = {
  tenantId: 'tenant-1',
  schoolId: 'school-1',
  schoolIdentity: 'identity-1',
};

describe('mounted sign-up safeguards', () => {
  afterEach(() => jest.restoreAllMocks());

  function setup(pending: Array<{ id: string }> = []) {
    const queryRaw = jest.fn().mockResolvedValue(pending);
    const db = {
      $transaction: jest.fn((work: (tx: object) => unknown) =>
        work({ $queryRaw: queryRaw }),
      ),
    };
    const safeguards = createSignupSafeguards({
      db: db as Parameters<typeof createSignupSafeguards>[0]['db'],
      digestKey: Buffer.alloc(32, 1),
      policyVersion: 'safeguard-v1',
      admission: { assertPractice: () => undefined },
      delivery: { deliver: () => Promise.resolve() },
    });
    return { safeguards, queryRaw };
  }

  it('derives keyed, separated digests and refuses facts it was not given', async () => {
    const digest = signupSafeguardDigest(Buffer.alloc(32, 1));
    expect(digest('mailbox', 'a')).toMatch(/^[0-9a-f]{64}$/);
    expect(digest('mailbox', 'a')).not.toBe(digest('address', 'a'));
    const none = signupIdentities(digest, 'device-1');
    await expect(none.device('ignored')).resolves.toBe('device-1');
    await expect(none.verifiedOwner('r')).rejects.toThrow(
      'SIGNUP_OWNER_PROOF_INVALID',
    );
    await expect(none.schoolBinding('r')).rejects.toThrow(
      'SIGNUP_TRIAL_SCHOOL_REQUIRED',
    );
    const known = signupIdentities(digest, 'device-1', person, school);
    await expect(known.verifiedOwner('r')).resolves.toEqual({
      subjectId: 'subject-1',
      mailboxDigest: digest('mailbox', 'founder@example.test'),
    });
    await expect(known.schoolBinding('r')).resolves.toBe(school);
    await expect(
      refusingSignupOperator.authorize({
        actorId: 'a',
        reason: 'r',
        schoolDigest: 's',
        mailboxDigest: 'm',
      }),
    ).rejects.toMatchObject({
      response: { code: 'SIGNUP_OPERATOR_AUTHORITY_UNAVAILABLE' },
    });
  });

  it('answers an exhausted registration budget with a coded refusal', async () => {
    const reserve = jest
      .spyOn(SignupBudgetsService.prototype, 'reserve')
      .mockResolvedValue({ admitted: true });
    const input = { email: 'a@example.test', address: '192.0.2.1' };
    const { safeguards } = setup();
    await expect(
      safeguards.reserve({ ...input, deviceHandle: 'd' }),
    ).resolves.toMatch(/^[0-9a-f-]{36}$/);
    reserve.mockResolvedValue({ admitted: false });
    await expect(
      safeguards.reserve({ ...input, deviceHandle: 'd' }),
    ).rejects.toMatchObject({
      status: 429,
      response: { code: 'SELF_SIGNUP_TRY_LATER' },
    });
  });

  it('issues a continuation only within budget and always answers the same', async () => {
    const reserve = jest
      .spyOn(SignupBudgetsService.prototype, 'reserve')
      .mockResolvedValue({ admitted: true });
    const issue = jest
      .spyOn(SignupContinuationService.prototype, 'issue')
      .mockResolvedValue({ accepted: true });
    const { safeguards } = setup();
    const input = {
      email: 'a@example.test',
      address: '192.0.2.1',
      deviceHandle: 'd',
    };
    await expect(safeguards.requestContinuation(input)).resolves.toEqual({
      accepted: true,
    });
    expect(issue).toHaveBeenCalledTimes(1);
    reserve.mockResolvedValue({ admitted: false });
    await expect(safeguards.requestContinuation(input)).resolves.toEqual({
      accepted: true,
    });
    expect(issue).toHaveBeenCalledTimes(1);
  });

  it('keeps one pending record per mailbox and confirms only an existing one', async () => {
    const register = jest
      .spyOn(SignupProgressService.prototype, 'register')
      .mockImplementation(() => Promise.resolve({} as never));
    const confirm = jest
      .spyOn(SignupProgressService.prototype, 'confirm')
      .mockImplementation(() => Promise.resolve({} as never));
    const input = {
      id: 'challenge-1',
      email: 'a@example.test',
      reservationId: 'reservation-1',
    };
    const empty = setup();
    await empty.safeguards.registered(input);
    await empty.safeguards.confirmed(person);
    expect(register).toHaveBeenCalledTimes(1);
    expect(confirm).not.toHaveBeenCalled();
    const held = setup([{ id: 'pending-1' }]);
    await held.safeguards.registered(input);
    await held.safeguards.confirmed(person);
    expect(register).toHaveBeenCalledTimes(1);
    expect(confirm).toHaveBeenCalledWith('pending-1');
  });

  it('binds and claims on the school transaction, and claims nothing without a record', async () => {
    const confirm = jest
      .spyOn(SignupProgressService.prototype, 'confirm')
      .mockResolvedValue({ revision: 3 } as never);
    const attach = jest
      .spyOn(SignupProgressService.prototype, 'attachSchool')
      .mockResolvedValue();
    const claim = jest
      .spyOn(SignupTrialService.prototype, 'claimInTransaction')
      .mockResolvedValue({} as never);
    const checkpoint = jest
      .spyOn(SignupProgressService.prototype, 'checkpoint')
      .mockResolvedValue({} as never);
    const { safeguards } = setup();
    const input = { claimId: 'signup-1', person, school };
    const tx = { $queryRaw: jest.fn().mockResolvedValue([]) };
    await safeguards.schoolOpened(tx, input);
    expect(confirm).not.toHaveBeenCalled();
    tx.$queryRaw.mockResolvedValue([{ id: 'pending-1' }]);
    await safeguards.schoolOpened(tx, input);
    expect(attach).toHaveBeenCalledWith('pending-1');
    expect(claim).toHaveBeenCalledWith(expect.anything(), {
      id: 'signup-1',
      registrationId: 'pending-1',
    });
    expect(checkpoint).toHaveBeenCalledWith({
      id: 'pending-1',
      revision: 3,
      step: 'complete',
      checkpoint: { quoteRef: null, paymentAttemptRef: null },
    });
  });
});

describe('INV-AUTHZ-554 trial offer issued by the published terms', () => {
  const scope = { tenantId: 'tenant-1', schoolId: 'school-1' };
  const tenant = { country_code: 'KE', currency: 'KES' };
  const terms = {
    terms_id: 'terms-1',
    version: 2,
    length_days: 30,
    sms_allowance: 5,
    effective_at: new Date('2026-12-22T00:00:00Z'),
    publication_id: 'publication-1',
    recorded_at: new Date('2026-12-21T00:00:00Z'),
    price_list_id: 'price-1',
  };
  const published = (value: typeof terms | null) => ({
    read: jest.fn().mockResolvedValue(value),
  });
  const answers = (...rows: object[][]) => {
    const queryRaw = jest.fn();
    for (const row of rows) queryRaw.mockResolvedValueOnce(row);
    return queryRaw;
  };
  const refused = { response: { code: 'SCHOOL_TRIAL_OFFER_UNAVAILABLE' } };

  it('refuses a foreign scope, missing terms, a length that cannot be offered and a missing author', async () => {
    for (const [source, rows] of [
      [published(terms), [[]]],
      [published(null), [[tenant]]],
      [published({ ...terms, length_days: 367 }), [[tenant]]],
      [published(terms), [[tenant], []]],
    ] as const)
      await expect(
        signupTrialOffers(source)({ $queryRaw: answers(...rows) })(scope),
      ).rejects.toMatchObject(refused);
  });

  it('BOOTSTRAP(3c) keeps grace at 14 days and reminders at 7, 3 and 1 whatever the tenant or terms row says', async () => {
    const wider = { grace_days: 99, graceDays: 99, trial_reminder_days: [30] };
    const queryRaw = answers(
      [{ ...tenant, ...wider, settings: wider }],
      [{ id: 'offer-1' }],
    );
    await expect(
      signupTrialOffers(published({ ...terms, ...wider }))({
        $queryRaw: queryRaw,
      })(scope),
    ).resolves.toMatchObject({ graceDays: 14, trialReminderDays: [7, 3, 1] });
  });

  it('writes an unpriced offer approved by the publication record and returns its policy', async () => {
    const queryRaw = answers([tenant], [{ id: 'offer-1' }]);
    const source = published(terms);
    await expect(
      signupTrialOffers(source)({ $queryRaw: queryRaw })(scope),
    ).resolves.toEqual({
      version: 'trial-terms-v2:terms-1',
      offerId: 'offer-1',
      offerVersion: 1,
      graceDays: 14,
      smsAllowance: 5,
      trialReminderDays: [7, 3, 1],
      renewalReminderDays: [],
    });
    // The terms are asked for the school's country on the same connection.
    expect(source.read).toHaveBeenCalledWith({ $queryRaw: queryRaw }, 'KE');
    const [strings, ...values] = queryRaw.mock.calls[1] as [string[]];
    expect(strings.join('?')).toContain('NULL,');
    expect(strings.join('?')).toContain('a.id');
    expect(values).toEqual(
      expect.arrayContaining([
        'publication-1',
        'tenant-1',
        'trial-terms:terms-1;price-list:price-1',
      ]),
    );
  });
});
