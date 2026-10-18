import { randomBytes, randomUUID } from 'node:crypto';
import { UnauthorizedException } from '@nestjs/common';
import { CaptureMailAdapter } from '../../src/transactional-mail/adapters/capture-mail.adapter';
import { TransactionalMailService } from '../../src/transactional-mail/transactional-mail.service';
import type {
  BffCeremonyComponents,
  CeremonyAccountEffects,
} from '../../src/auth/bff-ceremony.runtime';
import type {
  BffCeremonyClaim,
  BffCeremonyIssue,
  CeremonyChallengeStore,
} from '../../src/auth/bff-ceremony.store';
import type { BffCeremonyConfig } from '../../src/auth/bff-ceremony-config.helper';
import type {
  CeremonyAccount,
  CeremonyCreateInput,
  CeremonyCreateOutcome,
  CeremonyIdentityAdmin,
  CeremonyIdentityDirectory,
  CeremonyPasswordOutcome,
} from '../../src/auth/bff-ceremony-identity.helper';
import { BffHttpPolicy } from '../../src/auth/bff-http-policy.helper';
import { BffProviderExchange } from '../../src/auth/bff-provider-exchange.helper';
import { BffSessionAuthenticator } from '../../src/auth/bff-session-authenticator';
import { BffSessionLifecycle } from '../../src/auth/bff-session-lifecycle.helper';
import { BffSessionStore } from '../../src/auth/bff-session.store';
import {
  BffSessionCrypto,
  type BffCeremonyPurpose,
} from '../../src/auth/bff-session-crypto.helper';

export const PORTAL_ORIGIN = 'https://portal.brightpath.example';
export const USER_ID = '20000000-0000-4000-8000-000000000001';
export const TENANT_ID = '30000000-0000-4000-8000-000000000001';
export const GOOD_PASSWORD = 'Str0ng!Passphrase#2026';
export const OLD_PASSWORD = 'Old!Passw0rd#Before1';

export const CEREMONY_CONFIG: BffCeremonyConfig = Object.freeze({
  recoveryLinkMs: 30 * 60_000,
  setupLinkMs: 72 * 3_600_000,
  issueWindowSeconds: 3600,
  issueLimit: 3,
  claimAttempts: 3,
  verificationWindowSeconds: 900,
  verificationLimit: 5,
});

interface Challenge {
  id: string;
  purpose: BffCeremonyPurpose;
  userId: string;
  mailboxDigest: string;
  digest: string;
  origin: string;
  state: 'ISSUED' | 'CLAIMED' | 'CONSUMED' | 'SUPERSEDED' | 'FAILED';
  claimId: string | null;
  attempts: number;
  createdAt: number;
  expiresAt: number;
}

/**
 * Faithful in-memory model of the web_ceremony_* routines (same predicates,
 * same transitions), driven by an injectable clock. It is a unit-test double:
 * the SQL itself is proved on real PostgreSQL by the gate-[17] spec.
 */
export class MemoryCeremonyStore implements CeremonyChallengeStore {
  readonly rows: Challenge[] = [];
  readonly budgets = new Map<string, { startedAt: number; attempts: number }>();
  /** The next storage call rejects with this error, once. */
  failNext: Error | null = null;

  constructor(
    private readonly crypto: BffSessionCrypto,
    private readonly origin: string,
    private readonly now: () => number,
  ) {}

  private maybeFail(): void {
    if (this.failNext) {
      const error = this.failNext;
      this.failNext = null;
      throw error;
    }
  }

  issue(input: BffCeremonyIssue): Promise<string | null> {
    this.maybeFail();
    const recent = this.rows.filter(
      (row) =>
        row.userId === input.userId &&
        row.purpose === input.purpose &&
        row.createdAt > this.now() - input.windowSeconds * 1000,
    );
    if (recent.length >= input.limit) return Promise.resolve(null);
    for (const row of this.rows)
      if (
        row.userId === input.userId &&
        row.purpose === input.purpose &&
        row.state === 'ISSUED'
      )
        row.state = 'SUPERSEDED';
    const { token, digest } = this.crypto.createCeremonyToken(input.purpose);
    this.rows.push({
      id: randomUUID(),
      purpose: input.purpose,
      userId: input.userId,
      mailboxDigest: this.crypto.mailboxDigest(input.email),
      digest,
      origin: this.origin,
      state: 'ISSUED',
      claimId: null,
      attempts: 0,
      createdAt: this.now(),
      expiresAt: input.expiresAt.getTime(),
    });
    return Promise.resolve(token);
  }

  claim(
    purpose: BffCeremonyPurpose,
    token: string,
  ): Promise<BffCeremonyClaim | null> {
    this.maybeFail();
    let digest: string;
    try {
      digest = this.crypto.digestCeremonyToken(purpose, token);
    } catch {
      return Promise.resolve(null);
    }
    const row = this.rows.find(
      (candidate) =>
        candidate.digest === digest &&
        candidate.purpose === purpose &&
        candidate.origin === this.origin &&
        candidate.state === 'ISSUED' &&
        candidate.expiresAt > this.now(),
    );
    if (!row) return Promise.resolve(null);
    row.state = 'CLAIMED';
    row.claimId = randomUUID();
    return Promise.resolve({
      id: row.id,
      claimId: row.claimId,
      purpose: row.purpose,
      userId: row.userId,
      mailboxDigest: row.mailboxDigest,
      attempts: row.attempts,
      expiresAt: new Date(row.expiresAt),
    });
  }

  mailboxMatches(claim: BffCeremonyClaim, email: string): boolean {
    return this.crypto.mailboxMatches(claim.mailboxDigest, email);
  }

  private held(claim: BffCeremonyClaim): Challenge | undefined {
    return this.rows.find(
      (row) =>
        row.id === claim.id &&
        row.claimId === claim.claimId &&
        row.state === 'CLAIMED',
    );
  }

  release(
    claim: BffCeremonyClaim,
    maxAttempts: number,
  ): Promise<'RELEASED' | 'FAILED' | 'LOST'> {
    this.maybeFail();
    const row = this.held(claim);
    if (!row) return Promise.resolve('LOST');
    row.claimId = null;
    row.attempts += 1;
    if (row.expiresAt <= this.now() || row.attempts >= maxAttempts) {
      row.state = 'FAILED';
      return Promise.resolve('FAILED');
    }
    row.state = 'ISSUED';
    return Promise.resolve('RELEASED');
  }

  finish(claim: BffCeremonyClaim): Promise<boolean> {
    this.maybeFail();
    const row = this.held(claim);
    if (!row) return Promise.resolve(false);
    row.state = 'CONSUMED';
    row.claimId = null;
    for (const other of this.rows)
      if (other.userId === row.userId && other.state === 'ISSUED')
        other.state = 'SUPERSEDED';
    return Promise.resolve(true);
  }

  fail(claim: BffCeremonyClaim): Promise<boolean> {
    this.maybeFail();
    const row = this.held(claim);
    if (!row) return Promise.resolve(false);
    row.state = 'FAILED';
    row.claimId = null;
    return Promise.resolve(true);
  }

  beginVerification(
    userId: string,
    windowSeconds: number,
    limit: number,
  ): Promise<boolean> {
    this.maybeFail();
    const current = this.budgets.get(userId);
    if (!current || current.startedAt <= this.now() - windowSeconds * 1000)
      this.budgets.set(userId, { startedAt: this.now(), attempts: 0 });
    const budget = this.budgets.get(userId)!;
    if (budget.attempts >= limit) return Promise.resolve(false);
    budget.attempts += 1;
    return Promise.resolve(true);
  }

  verificationSucceeded(userId: string): Promise<void> {
    this.budgets.delete(userId);
    return Promise.resolve();
  }
}

export class MemoryDirectory implements CeremonyIdentityDirectory {
  readonly accounts = new Map<string, CeremonyAccount>();
  failNext: Error | null = null;

  add(over: Partial<CeremonyAccount> = {}): CeremonyAccount {
    const account: CeremonyAccount = {
      id: USER_ID,
      email: 'teacher@school.example',
      emailConfirmedAt: new Date('2026-09-01T08:00:00.000Z'),
      invitationMarker: null,
      profileStatus: 'active',
      ...over,
    };
    this.accounts.set(account.id, account);
    return account;
  }

  private check(): void {
    if (this.failNext) {
      const error = this.failNext;
      this.failNext = null;
      throw error;
    }
  }

  findByEmail(email: string): Promise<CeremonyAccount | null> {
    this.check();
    return Promise.resolve(
      [...this.accounts.values()].find(
        (account) => account.email === email.toLowerCase(),
      ) ?? null,
    );
  }

  findById(userId: string): Promise<CeremonyAccount | null> {
    this.check();
    return Promise.resolve(this.accounts.get(userId) ?? null);
  }
}

/** Provider admin double; outcomes are scripted per call, defaults succeed. */
export class MemoryAdmin implements CeremonyIdentityAdmin {
  readonly passwords = new Map<string, string>();
  readonly created: CeremonyCreateInput[] = [];
  readonly deleted: string[] = [];
  readonly setCalls: Array<{ userId: string; confirmEmail: boolean }> = [];
  createOutcomes: CeremonyCreateOutcome[] = [];
  passwordOutcomes: CeremonyPasswordOutcome[] = [];
  deleteOk = true;
  nextUserId = '60000000-0000-4000-8000-000000000001';

  createUser(input: CeremonyCreateInput): Promise<CeremonyCreateOutcome> {
    this.created.push(input);
    const scripted = this.createOutcomes.shift();
    if (scripted) return Promise.resolve(scripted);
    if (input.password) this.passwords.set(this.nextUserId, input.password);
    return Promise.resolve({ outcome: 'created', userId: this.nextUserId });
  }

  setPassword(
    userId: string,
    password: string,
    confirmEmail: boolean,
  ): Promise<CeremonyPasswordOutcome> {
    this.setCalls.push({ userId, confirmEmail });
    const outcome = this.passwordOutcomes.shift() ?? 'ok';
    if (outcome === 'ok') this.passwords.set(userId, password);
    return Promise.resolve(outcome);
  }

  deleteUser(userId: string): Promise<boolean> {
    this.deleted.push(userId);
    return Promise.resolve(this.deleteOk);
  }
}

export interface CeremonyHarness {
  components: BffCeremonyComponents;
  store: MemoryCeremonyStore;
  directory: MemoryDirectory;
  admin: MemoryAdmin;
  effects: CeremonyAccountEffects & {
    revoked: string[];
    portalRevoked: string[];
    nativeTerminated: Array<{ userId: string; keep: string | null }>;
    cleared: string[];
    reauthed: Array<{
      tenantId: string;
      userId: string;
      sessionId: string;
      at: Date;
    }>;
    failRevoke: number;
    failPortal: number;
    failNative: number;
  };
  capture: CaptureMailAdapter;
  mail: TransactionalMailService;
  crypto: BffSessionCrypto;
  policy: BffHttpPolicy;
  clock: { now: number };
  /** Provider password grant + sign-out double (the exchange). */
  provider: ProviderDouble;
  lifecycle: {
    passwordLogin: jest.SpiedFunction<BffSessionLifecycle['passwordLogin']>;
  };
  authenticator: {
    authenticateWithMaterial: jest.SpiedFunction<
      BffSessionAuthenticator['authenticateWithMaterial']
    >;
  };
  strategy: { validateProviderAccessToken: jest.Mock };
}

/** The real exchange type with its network calls replaced by an in-memory directory. */
class ProviderDouble extends BffProviderExchange {
  readonly passwords = new Map<string, string>([
    ['teacher@school.example', OLD_PASSWORD],
  ]);
  readonly signedOut: string[] = [];
  readonly grants: string[] = [];
  unavailable = false;

  constructor(readonly sub: string) {
    super(PORTAL_ORIGIN, 'throwaway-api-key', 1000);
  }

  override password(email: string, password: string) {
    this.grants.push(email);
    if (this.unavailable)
      return Promise.reject(new Error('Identity provider is unavailable'));
    if (this.passwords.get(email) !== password)
      return Promise.reject(new UnauthorizedException('Authentication failed'));
    return Promise.resolve({
      accessToken: `throwaway-access-${randomUUID()}`,
      refreshToken: 'throwaway-refresh',
    });
  }

  override signOut(accessToken: string): Promise<void> {
    this.signedOut.push(accessToken);
    return Promise.resolve();
  }
}

/** Everything the ceremony helpers and routes depend on, in memory. */
export function makeCeremonyHarness(
  overrides: { config?: Partial<BffCeremonyConfig> } = {},
): CeremonyHarness {
  const key = {
    id: 'k1',
    handleKey: randomBytes(32),
    encryptionKey: randomBytes(32),
  };
  const crypto = new BffSessionCrypto('k1', [key]);
  const clock = { now: Date.parse('2026-10-07T12:00:00.000Z') };
  const store = new MemoryCeremonyStore(crypto, PORTAL_ORIGIN, () => clock.now);
  const directory = new MemoryDirectory();
  const admin = new MemoryAdmin();
  const capture = new CaptureMailAdapter();
  const mail = new TransactionalMailService(capture, PORTAL_ORIGIN);
  const policy = new BffHttpPolicy(PORTAL_ORIGIN, 3600, crypto);
  const effects = {
    revoked: [] as string[],
    portalRevoked: [] as string[],
    nativeTerminated: [] as Array<{ userId: string; keep: string | null }>,
    failPortal: 0,
    failNative: 0,
    cleared: [] as string[],
    reauthed: [] as Array<{
      tenantId: string;
      userId: string;
      sessionId: string;
      at: Date;
    }>,
    failRevoke: 0,
    revokeAllSessions(userId: string): Promise<void> {
      if (effects.failRevoke > 0) {
        effects.failRevoke -= 1;
        return Promise.reject(new Error('storage down'));
      }
      effects.revoked.push(userId);
      return Promise.resolve();
    },
    revokePortalSessions(userId: string): Promise<void> {
      if (effects.failPortal > 0) {
        effects.failPortal -= 1;
        return Promise.reject(new Error('storage down'));
      }
      effects.portalRevoked.push(userId);
      return Promise.resolve();
    },
    terminateOtherNativeSessions(
      userId: string,
      keep: string | null,
    ): Promise<void> {
      if (effects.failNative > 0) {
        effects.failNative -= 1;
        return Promise.reject(new Error('storage down'));
      }
      effects.nativeTerminated.push({ userId, keep });
      return Promise.resolve();
    },
    clearForcedPasswordChange(userId: string): Promise<void> {
      effects.cleared.push(userId);
      return Promise.resolve();
    },
    recordReauthentication(
      scope: { tenantId: string; userId: string; sessionId: string },
      at: Date,
    ): Promise<number> {
      effects.reauthed.push({ ...scope, at });
      return Promise.resolve(1);
    },
  };
  const provider = new ProviderDouble(USER_ID);
  const strategy = { validateProviderAccessToken: jest.fn() };
  strategy.validateProviderAccessToken.mockImplementation(() =>
    Promise.resolve({ userId: provider.sub }),
  );
  const db = { $queryRaw: jest.fn() };
  const sessionStore = new BffSessionStore(db, crypto);
  const authenticator = new BffSessionAuthenticator(sessionStore, strategy);
  const lifecycle = new BffSessionLifecycle(
    db,
    sessionStore,
    provider,
    strategy,
    authenticator,
    {
      idleMs: 60_000,
      absoluteMs: 3_600_000,
      loginAttemptMs: 5_000,
      refreshAttemptMs: 5_000,
    },
  );
  const authenticateWithMaterial = jest
    .spyOn(authenticator, 'authenticateWithMaterial')
    .mockImplementation(() =>
      Promise.reject(new Error('authenticateWithMaterial not stubbed')),
    );
  const passwordLogin = jest
    .spyOn(lifecycle, 'passwordLogin')
    .mockImplementation(() =>
      Promise.reject(new Error('passwordLogin not stubbed')),
    );
  const components: BffCeremonyComponents = {
    config: { ...CEREMONY_CONFIG, ...overrides.config },
    web: {
      policy,
      store: sessionStore,
      lifecycle,
      authenticator,
      crypto,
      provider,
      portalOrigin: PORTAL_ORIGIN,
    },
    store,
    directory,
    admin,
    effects,
    strategy,
  };
  return {
    components,
    store,
    directory,
    admin,
    effects,
    capture,
    mail,
    crypto,
    policy,
    clock,
    provider,
    lifecycle: { passwordLogin },
    authenticator: { authenticateWithMaterial },
    strategy,
  };
}
