import {
  bffFixture,
  sessionRow,
  practiceEnvironment,
  bootFixture,
} from './signup-integration.spec-helper';
import { SignupPracticeAdmission } from './signup-practice-admission.helper';
import { uninstalledBootSource } from '../release-authority/release-authority-gate.helper';
import {
  challengeId,
  subjectId,
  testPassword,
} from '../auth/self-signup/signup.spec-helper';
import { createSignupPersonBffRuntime } from './signup-person-bff.runtime';
import { SignupSchoolHandoff } from './signup-school-handoff.helper';
import { signupVerifiedOwner } from './signup-trial-opening.helper';
import { SignupIntegrationModule } from './signup-integration.module';
import { signupTrialOffers } from './signup-published-trial-offer.helper';
import { refusingSignupTrialTerms } from './signup-trial-terms.port';
import { signupContinuationDelivery } from './signup-person-bff.runtime';
import {
  SCHOOL_STANDING,
  type SchoolStanding,
} from '../school-standing/school-standing.service';
import { SignupBudgetsService } from '../signup-safeguards/signup-budgets.service';
import {
  SIGNUP_PERSON_BFF_RUNTIME,
  type SignupPersonBffRuntime,
} from './signup-person-bff.runtime';
import * as trialAdapter from '../school-signup/school-signup-trial.helper';
import { SignupStore } from '../auth/self-signup/signup.store';
import { SignupAdminProvider } from '../auth/self-signup/signup-provider.helper';
import { registration } from '../auth/self-signup/signup.spec-helper';

describe('pre-school custody and person handoff', () => {
  it('stores only a keyed handle, published lifetime and server-created intent', async () => {
    const f = bffFixture();
    const created = await f.sessions.create();
    expect(created.session.stage).toBe('register');
    const sql = f.query.mock.calls[0];
    expect(sql[0].join('')).toContain('LEAST(registration_ttl_seconds,');
    expect(sql).not.toContain(created.handle);
    expect(sql).toContain(f.crypto.digestHandle(created.handle));
    f.query.mockResolvedValue([]);
    await expect(f.sessions.create()).rejects.toThrow(
      'SELF_SIGNUP_POLICY_UNAVAILABLE',
    );
  });
  it('reads only exact nonterminal unexpired custody and refuses absence', async () => {
    const f = bffFixture();
    expect((await f.sessions.read(f.handle)).id).toBe(sessionRow().id);
    expect(f.query.mock.calls[0][0].join('')).toContain(
      "stage<>'consumed' AND expires_at>clock_timestamp()",
    );
    f.query.mockResolvedValue([]);
    await expect(f.sessions.read(f.handle)).rejects.toThrow(
      'SIGNUP_CUSTODY_UNAVAILABLE',
    );
  });
  it('claims before registration, keeps the challenge server-held, and resumes', async () => {
    const f = bffFixture();
    expect(
      await f.service.register(
        f.handle,
        { email: 'founder@example.test', password: testPassword() },
        '192.0.2.1',
      ),
    ).toEqual({ stage: 'confirm_email' });
    expect(f.person.register).toHaveBeenCalledWith(
      {
        email: 'founder@example.test',
        password: testPassword(),
        method: 'email_password',
      },
      '192.0.2.1',
    );
    expect(f.query.mock.invocationCallOrder[0]).toBeLessThan(
      f.person.register.mock.invocationCallOrder[0],
    );
    expect(f.query.mock.calls[1]).toContain(challengeId);
    expect(await f.service.resume(f.handle)).toEqual({ stage: 'register' });
    f.query.mockResolvedValue([sessionRow({ stage: 'registering' })]);
    await expect(f.service.resume(f.handle)).rejects.toThrow(
      'SIGNUP_OUTCOME_UNKNOWN',
    );
  });
  it('restores retryable registration after a refusal and never fabricates a confirmation', async () => {
    const f = bffFixture();
    f.person.register.mockRejectedValue(new Error('SELF_SIGNUP_TRY_LATER'));
    await expect(
      f.service.register(
        f.handle,
        { email: 'founder@example.test', password: testPassword() },
        '192.0.2.1',
      ),
    ).rejects.toThrow('SELF_SIGNUP_TRY_LATER');
    expect(f.query.mock.calls[1]).toContain(null);
    f.query.mockResolvedValue([]);
    await expect(
      f.service.register(
        f.handle,
        { email: 'founder@example.test', password: testPassword() },
        '192.0.2.1',
      ),
    ).rejects.toThrow('SIGNUP_CUSTODY_CHANGED');
    expect(f.person.register).toHaveBeenCalledTimes(1);
  });
  it('confirms only its own server-held challenge and verified subject', async () => {
    const f = bffFixture();
    f.query.mockResolvedValue([
      sessionRow({ stage: 'confirm_email', challenge_id: challengeId }),
    ]);
    f.registrations.readChallenge.mockResolvedValueOnce(null);
    expect(await f.service.confirm(f.handle, '000001', '192.0.2.1')).toEqual({
      stage: 'school_details',
    });
    expect(f.person.confirm).toHaveBeenCalledWith(
      challengeId,
      '000001',
      '192.0.2.1',
    );
    expect(f.query.mock.calls[1]).toContain(subjectId);
    f.person.confirm.mockClear();
    await f.service.confirm(f.handle, '000001', '192.0.2.1');
    expect(f.person.confirm).not.toHaveBeenCalled();
    f.registrations.readChallenge.mockResolvedValue(null);
    await expect(
      f.service.confirm(f.handle, '000001', '192.0.2.1'),
    ).rejects.toThrow('SELF_SIGNUP_PROOF_INVALID');
    f.query.mockResolvedValue([sessionRow()]);
    await expect(
      f.service.confirm(f.handle, '000001', '192.0.2.1'),
    ).rejects.toThrow('SELF_SIGNUP_PROOF_INVALID');
  });
  it('CAS fences every late write and terminal consumption uses the school transaction', async () => {
    const f = bffFixture();
    const row = sessionRow({
      stage: 'school_details',
      subject_id: subjectId,
      challenge_id: challengeId,
    });
    await f.sessions.consume({ $queryRaw: f.query }, row);
    expect(f.query.mock.calls[0][0].join('')).toContain("stage='consumed'");
    f.query.mockResolvedValue([]);
    await expect(
      f.sessions.consume({ $queryRaw: f.query }, row),
    ).rejects.toThrow('SIGNUP_CUSTODY_CHANGED');
    await expect(f.sessions.registered(row, challengeId)).rejects.toThrow(
      'SIGNUP_CUSTODY_CHANGED',
    );
    await expect(f.sessions.confirmed(row, subjectId)).rejects.toThrow(
      'SIGNUP_CUSTODY_CHANGED',
    );
  });
});

describe('practice installation refuses unless every authority term holds', () => {
  afterEach(() => jest.restoreAllMocks());
  it('composes the delivered implementation with explicit policy and local-only capture, refusing missing material', async () => {
    const f = bffFixture();
    const db = { $queryRaw: f.query, $transaction: jest.fn() };
    const boot = bootFixture();
    const env = {
      ...practiceEnvironment(),
      BFF_WEB_SESSION_ENABLED: 'true',
      BFF_SESSION_ACTIVE_KEY_ID: 'v1',
      BFF_SESSION_KEYS: 'v1',
      BFF_IDLE_TIMEOUT_SECONDS: '600',
      BFF_ABSOLUTE_TIMEOUT_SECONDS: '600',
      BFF_HANDLE_KEY_V1: Buffer.alloc(32, 1).toString('base64url'),
      BFF_ENCRYPTION_KEY_V1: Buffer.alloc(32, 2).toString('base64url'),
      SELF_SIGNUP_HASH_KEY: Buffer.alloc(32, 3).toString('base64url'),
      SELF_SIGNUP_POLICY_VERSION: 'practice-v1',
      SIGNUP_SAFEGUARD_POLICY_VERSION: 'safeguard-v1',
      SUPABASE_URL: 'https://provider.test',
      SUPABASE_SERVICE_ROLE_KEY: 'test-token-1',
    };
    jest
      .spyOn(SignupBudgetsService.prototype, 'reserve')
      .mockResolvedValue({ admitted: true });
    expect(createSignupPersonBffRuntime(db, boot, null, () => env)).toBeNull();
    expect(
      createSignupPersonBffRuntime(db, boot, f.runtime.bff, () => ({
        ...env,
        SIGNUP_SAFEGUARD_POLICY_VERSION: undefined,
      })),
    ).toBeNull();
    expect(
      createSignupPersonBffRuntime(db, boot, f.runtime.bff, () => ({
        ...env,
        SELF_SIGNUP_HASH_KEY: undefined,
      })),
    ).toBeNull();
    expect(
      createSignupPersonBffRuntime(db, boot, f.runtime.bff, () => ({
        ...env,
        SELF_SIGNUP_POLICY_VERSION: undefined,
      })),
    ).toBeNull();
    const runtime = createSignupPersonBffRuntime(
      db,
      boot,
      f.runtime.bff,
      () => env,
    );
    if (!runtime) throw new Error('Expected configured practice runtime');
    jest.spyOn(SignupStore.prototype, 'charge').mockResolvedValue(true);
    jest
      .spyOn(SignupStore.prototype, 'reserve')
      .mockResolvedValue(registration({ state: 'creating' }));
    jest
      .spyOn(SignupStore.prototype, 'issue')
      .mockResolvedValue(registration());
    jest.spyOn(SignupAdminProvider.prototype, 'create').mockResolvedValue();
    jest.spyOn(SignupAdminProvider.prototype, 'read').mockResolvedValue({
      id: subjectId,
      email: 'founder@example.test',
      confirmed: false,
    });
    expect(
      await runtime.service.register(
        f.handle,
        { email: 'founder@example.test', password: testPassword() },
        '192.0.2.1',
      ),
    ).toEqual({ stage: 'confirm_email' });
    expect(runtime.mailbox.take('founder@example.test')?.text).toMatch(/\d{6}/);
    // No trial offer authority bound: school opening stays refused.
    expect(runtime.openSchool).toBeNull();
    const bound = createSignupPersonBffRuntime(
      db,
      boot,
      f.runtime.bff,
      () => ({ ...env, SUPABASE_ANON_KEY: 'test-token-1' }),
      {
        strategy: { validateProviderAccessToken: jest.fn() },
        offers: () => () => Promise.resolve(null),
        terms: refusingSignupTrialTerms,
      },
    );
    expect(bound?.openSchool).toBeInstanceOf(SignupSchoolHandoff);
    // The bound handoff asks the published terms before any password step.
    f.query
      .mockResolvedValueOnce([
        sessionRow({ stage: 'school_details', subject_id: subjectId }),
      ])
      .mockResolvedValueOnce([{ email: 'founder@example.test' }]);
    await expect(
      bound?.openSchool?.open(f.handle, testPassword(), 'idem-0001', {
        name: 'Synthetic',
        country_code: 'KE',
        institution_type: 'PRIMARY',
        topology: 'standalone',
        expected_student_count: 1,
      }),
    ).rejects.toMatchObject({
      response: { code: 'SCHOOL_TRIAL_OFFER_UNAVAILABLE' },
    });
  });
  it('accepts a verified marked practice boot only with the explicit switch', () => {
    const env = practiceEnvironment();
    const boot = bootFixture();
    expect(() =>
      new SignupPracticeAdmission(boot, () => env).assertPractice(),
    ).not.toThrow();
    for (const patch of [
      { SELF_SIGNUP_ENABLED: undefined },
      { NODE_ENV: 'production' },
      { VERCEL: '1' },
      { BRIGHTPATH_RELEASE_PRACTICE_STACK: undefined },
    ]) {
      expect(() =>
        new SignupPracticeAdmission(boot, () => ({
          ...env,
          ...patch,
        })).assertPractice(),
      ).toThrow('RELEASE.OPERATION.DISABLED');
    }
    expect(() =>
      new SignupPracticeAdmission(
        uninstalledBootSource({}),
        () => env,
      ).assertPractice(),
    ).toThrow('RELEASE.OPERATION.DISABLED');
  });
  it('disabled or release configuration reads no provider settings and creates no runtime', () => {
    const f = bffFixture();
    const db = { $queryRaw: f.query, $transaction: jest.fn() };
    expect(
      createSignupPersonBffRuntime(
        db,
        uninstalledBootSource({}),
        null,
        () => ({}),
      ),
    ).toBeNull();
    expect(
      createSignupPersonBffRuntime(
        db,
        uninstalledBootSource({}),
        f.runtime.bff,
        () => ({ SELF_SIGNUP_ENABLED: 'true', NODE_ENV: 'production' }),
      ),
    ).toBeNull();
    expect(f.query).not.toHaveBeenCalled();
    const env = practiceEnvironment();
    const boot = bootFixture();
    expect(
      createSignupPersonBffRuntime(db, boot, f.runtime.bff, () => env),
    ).toBeNull();
    expect(f.query).not.toHaveBeenCalled();
  });
});

describe('refusing module defaults and the school opening composition', () => {
  afterEach(() => jest.restoreAllMocks());

  it('binds the published-terms offer source and builds no runtime while switched off', () => {
    const providers = Reflect.getMetadata(
      'providers',
      SignupIntegrationModule,
    ) as Array<{
      provide?: symbol;
      useValue?: unknown;
      useFactory?: (...args: unknown[]) => SignupPersonBffRuntime | null;
    }>;
    expect(
      providers.find((p) => p.provide?.toString().includes('TRIAL_OFFERS'))
        ?.useValue,
    ).toBeUndefined();
    expect(
      providers.find((p) => p.provide?.toString().includes('TRIAL_OFFERS'))
        ?.useFactory,
    ).toBe(signupTrialOffers);
    const factory = providers.find(
      (p) => p.provide === SIGNUP_PERSON_BFF_RUNTIME,
    )?.useFactory;
    const query = jest.fn();
    expect(
      factory?.(
        { $queryRaw: query, $transaction: jest.fn() },
        uninstalledBootSource({}),
        null,
        { validateProviderAccessToken: jest.fn() },
        null,
      ),
    ).toBeNull();
    // The default environment source is the process, where the switch is unset.
    expect(
      createSignupPersonBffRuntime(
        { $queryRaw: query, $transaction: jest.fn() },
        uninstalledBootSource({}),
        null,
      ),
    ).toBeNull();
    expect(query).not.toHaveBeenCalled();
  });

  it('composes a standing source that is inactive while practice sign-up is off', () => {
    const providers = Reflect.getMetadata(
      'providers',
      SignupIntegrationModule,
    ) as Array<{
      provide?: symbol;
      useFactory?: (...args: unknown[]) => SchoolStanding;
    }>;
    const standing = providers
      .find((p) => p.provide === SCHOOL_STANDING)
      ?.useFactory?.({ $queryRaw: jest.fn() }, uninstalledBootSource({}));
    expect(standing?.active()).toBe(false);
  });

  it('delivers a continuation to the local capture only, under practice admission', async () => {
    const mailbox = { initiate: jest.fn().mockResolvedValue({}) };
    const admission = { assertPractice: jest.fn() };
    await signupContinuationDelivery(mailbox, admission).deliver({
      mailbox: 'a@example.test',
      continuation: 'continuation-1',
      expiresAt: new Date(),
    });
    expect(admission.assertPractice).toHaveBeenCalledTimes(1);
    expect(mailbox.initiate).toHaveBeenCalledWith(
      expect.objectContaining({
        to: 'a@example.test',
        text: 'continuation-1',
      }),
      expect.any(String),
    );
  });

  it('reads the founder for one tenant and school only, and nothing when ambiguous', async () => {
    const query = jest
      .fn()
      .mockResolvedValueOnce([
        { subjectId, emailIdentity: 'founder@example.test' },
      ]);
    const read = signupVerifiedOwner({ $queryRaw: query });
    const scope = { tenantId: 'tenant-1', schoolId: 'school-1' };
    await expect(read(scope)).resolves.toEqual({
      subjectId,
      emailIdentity: 'founder@example.test',
    });
    const [strings, ...values] = query.mock.calls[0] as [string[], ...string[]];
    expect(strings.join('?')).toContain('m.tenant_id = ?');
    expect(strings.join('?')).toContain('s.id = ?');
    expect(values).toEqual(['tenant-1', 'tenant-1', 'school-1']);
    query.mockResolvedValue([]);
    await expect(read(scope)).resolves.toBeNull();
  });

  it('opens a trial only from the founder read and the bound offer, on the same connection', async () => {
    const f = bffFixture();
    const adapter = jest.spyOn(trialAdapter, 'schoolSignupTrial');
    const policy = jest.fn();
    const offers = jest.fn().mockReturnValue(policy);
    const env = {
      ...practiceEnvironment(),
      BFF_WEB_SESSION_ENABLED: 'true',
      BFF_SESSION_ACTIVE_KEY_ID: 'v1',
      BFF_SESSION_KEYS: 'v1',
      BFF_IDLE_TIMEOUT_SECONDS: '600',
      BFF_ABSOLUTE_TIMEOUT_SECONDS: '600',
      BFF_HANDLE_KEY_V1: Buffer.alloc(32, 1).toString('base64url'),
      BFF_ENCRYPTION_KEY_V1: Buffer.alloc(32, 2).toString('base64url'),
      SELF_SIGNUP_HASH_KEY: Buffer.alloc(32, 3).toString('base64url'),
      SELF_SIGNUP_POLICY_VERSION: 'practice-v1',
      SIGNUP_SAFEGUARD_POLICY_VERSION: 'safeguard-v1',
      SUPABASE_URL: 'https://provider.test',
      SUPABASE_ANON_KEY: 'test-token-1',
      SUPABASE_SERVICE_ROLE_KEY: 'test-token-1',
    };
    createSignupPersonBffRuntime(
      { $queryRaw: f.query, $transaction: jest.fn() },
      bootFixture(),
      f.runtime.bff,
      () => env,
      {
        strategy: { validateProviderAccessToken: jest.fn() },
        offers,
        terms: refusingSignupTrialTerms,
      },
    );
    const [opening, , clock] = adapter.mock.calls[0];
    const connection = { $queryRaw: jest.fn().mockResolvedValue([]) };
    const port = opening(connection);
    expect(port.policy).toBe(policy);
    expect(offers).toHaveBeenCalledWith(connection);
    await expect(
      port.verifiedOwner({ tenantId: 'tenant-1', schoolId: 'school-1' }),
    ).resolves.toBeNull();
    expect(connection.$queryRaw).toHaveBeenCalledTimes(1);
    expect(clock.now()).toBeInstanceOf(Date);
  });
});
