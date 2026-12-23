/**
 * INV-SEC-110 (security start-now item 26): recovery start is
 * indistinguishable by body, status and caller-visible time for a known and an
 * unknown address. Both branches pay the same identity lookup; everything only
 * a known address triggers (link issue and delivery) is detached from the
 * response, so its latency, a never-settling delivery or a delivery failure
 * never reaches the caller. Time is jest's fake clock: every fake dependency
 * takes its latency as a timer, and the caller's resume time is read from the
 * same clock.
 */
import { HTTP_CODE_METADATA } from '@nestjs/common/constants';
import type { Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { loadBffConfig } from '../bff-config.helper';
import { createBffWebSessionRuntime } from '../bff-web-session.runtime';
import { IDENTITY_OPAQUE_MESSAGE } from './ceremony-catalogue';
import { CeremonyLinkStore } from './ceremony-link.store';
import type { WebCeremonyProviderPort } from './ceremony-provider.port';
import { CEREMONY_SIGNALS } from './ceremony-signals.helper';
import { RecoveryCeremony } from './recovery-ceremony.helper';
import { RecoveryCeremonyController } from './recovery-ceremony.controller';
import { createWebCeremoniesRuntime } from './web-ceremonies.runtime';

const ORIGIN = 'https://portal.brightpath.example';
const USER = '11111111-1111-4111-8111-111111111111';
const LINK_ID = '22222222-2222-4222-8222-222222222222';
const KNOWN = 'registered@school.example';
const UNKNOWN = 'nobody@school.example';
const LOOKUP_MS = 5;
const ISSUE_MS = 40;
const DELIVERY_MS = 300;
/** Long enough for every detached step of the known branch to finish. */
const SETTLE_MS = 10_000;

const ENV: Record<string, string | undefined> = {
  BFF_WEB_SESSION_ENABLED: 'true',
  BFF_CEREMONIES_ENABLED: 'true',
  BFF_PORTAL_ORIGIN: ORIGIN,
  BFF_LOGIN_ATTEMPT_SECONDS: '30',
  BFF_REFRESH_ATTEMPT_SECONDS: '30',
  BFF_PROVIDER_TIMEOUT_MS: '10000',
  SUPABASE_INTERNAL_URL: 'https://identity.brightpath.example',
  BFF_SESSION_ACTIVE_KEY_ID: 'v1',
  BFF_SESSION_KEYS: 'v1',
  BFF_HANDLE_KEY_V1: Buffer.alloc(32, 1).toString('base64url'),
  BFF_ENCRYPTION_KEY_V1: Buffer.alloc(32, 2).toString('base64url'),
  BFF_IDLE_TIMEOUT_SECONDS: '900',
  BFF_ABSOLUTE_TIMEOUT_SECONDS: '3600',
  SUPABASE_URL: 'https://identity.brightpath.example',
  SUPABASE_ANON_KEY: Buffer.alloc(32, 3).toString('base64url'),
};

const delay = (ms: number) =>
  new Promise<void>((resolve) => setTimeout(resolve, ms));

interface Deferred {
  readonly promise: Promise<void>;
  resolve(): void;
  settled(): boolean;
}

function deferred(): Deferred {
  let done = false;
  let release: () => void = () => undefined;
  const promise = new Promise<void>((resolve) => {
    release = resolve;
  }).then(() => {
    done = true;
  });
  return { promise, resolve: () => release(), settled: () => done };
}

type Outcome<T> =
  | { readonly kind: 'value'; readonly value: T; readonly elapsedMs: number }
  | { readonly kind: 'error'; readonly error: unknown };

/** Runs one call on the fake clock; undefined = the caller never resumed. */
async function timed<T>(
  call: () => Promise<T>,
  budgetMs = SETTLE_MS,
): Promise<Outcome<T> | undefined> {
  const startedAt = Date.now();
  let outcome: Outcome<T> | undefined;
  void call().then(
    (value) => {
      outcome = { kind: 'value', value, elapsedMs: Date.now() - startedAt };
    },
    (error: unknown) => {
      outcome = { kind: 'error', error };
    },
  );
  await jest.advanceTimersByTimeAsync(budgetMs);
  return outcome;
}

const prisma = new PrismaService();

function harness(deliver: () => Promise<void>) {
  const db = {
    $queryRaw: jest.fn().mockImplementation(async (query: Prisma.Sql) => {
      await delay(LOOKUP_MS);
      return query.values.includes(KNOWN) ? [{ id: USER }] : [];
    }),
  };
  // A real store whose issue step is replaced: only the latency differs.
  const links = new CeremonyLinkStore(prisma, null);
  const issue = jest.spyOn(links, 'issue').mockImplementation(async () => {
    await delay(ISSUE_MS);
    return { token: 'T'.repeat(43), linkId: LINK_ID };
  });
  const provider: jest.Mocked<WebCeremonyProviderPort> = {
    setPassword: jest.fn(),
    verifyPassword: jest.fn(),
    deliverLink: jest.fn().mockImplementation(deliver),
    createEmailPasswordSubject: jest.fn(),
    enrollTotp: jest.fn(),
    verifyTotp: jest.fn(),
    removeFactor: jest.fn(),
  };
  const signals = { emit: jest.fn() };
  const recovery = new RecoveryCeremony({
    db,
    links,
    provider,
    sessions: { revokeAll: jest.fn() },
    revokeBearerSessions: jest.fn(),
    revokeProviderSessions: jest.fn(),
    reconcileProviderSessions: jest.fn(),
    signals,
    origin: ORIGIN,
    now: () => Date.now(),
  });
  const bff = createBffWebSessionRuntime(
    loadBffConfig(ENV),
    ENV,
    { $queryRaw: jest.fn() },
    { validateProviderAccessToken: jest.fn() },
  );
  const base = createWebCeremoniesRuntime(ENV, bff, prisma);
  if (!base) throw new Error('ceremony runtime must be registered');
  const controller = new RecoveryCeremonyController({ ...base, recovery });
  return { recovery, controller, db, issue, provider, signals };
}

const slowDelivery = () => delay(DELIVERY_MS);

describe('INV-SEC-110 recovery start is indistinguishable for known and unknown addresses', () => {
  beforeEach(() => {
    jest.useFakeTimers({ now: Date.parse('2026-12-04T09:00:00Z') });
  });
  afterEach(() => {
    jest.useRealTimers();
  });
  afterAll(async () => {
    await prisma.$disconnect();
  });

  it('INV-SEC-110 a known and an unknown address resume the caller after the same time with the same result', async () => {
    const h = harness(slowDelivery);
    const known = await timed(() => h.recovery.startRecovery(KNOWN));
    const unknown = await timed(() => h.recovery.startRecovery(UNKNOWN));

    expect(known).toEqual({
      kind: 'value',
      value: undefined,
      elapsedMs: LOOKUP_MS,
    });
    expect(unknown).toEqual(known);
    // The known branch really did the slow work; it just did not wait for it.
    expect(h.issue).toHaveBeenCalledTimes(1);
    expect(h.provider.deliverLink).toHaveBeenCalledTimes(1);
    expect(h.db.$queryRaw).toHaveBeenCalledTimes(2);
  });

  it('INV-SEC-110 the HTTP route answers the same status, body and time for both addresses', async () => {
    const h = harness(slowDelivery);
    const known = await timed(() =>
      h.controller.startRecovery({ email: KNOWN }),
    );
    const unknown = await timed(() =>
      h.controller.startRecovery({ email: UNKNOWN }),
    );

    expect(known).toEqual({
      kind: 'value',
      value: { message: IDENTITY_OPAQUE_MESSAGE },
      elapsedMs: LOOKUP_MS,
    });
    expect(unknown).toEqual(known);
    // One static status for every input: the route cannot branch on existence.
    expect(
      Reflect.getMetadata(
        HTTP_CODE_METADATA,
        RecoveryCeremonyController.prototype.startRecovery,
      ),
    ).toBe(202);
    expect(h.provider.deliverLink).toHaveBeenCalledTimes(1);
  });

  it('INV-SEC-110 the caller resumes while the known address delivery is still pending', async () => {
    const delivery = deferred();
    const h = harness(() => delivery.promise);
    const known = await timed(() => h.recovery.startRecovery(KNOWN));

    expect(known).toEqual({
      kind: 'value',
      value: undefined,
      elapsedMs: LOOKUP_MS,
    });
    expect(h.provider.deliverLink).toHaveBeenCalledWith(
      USER,
      'RECOVERY',
      `${ORIGIN}/auth/recovery#token=${'T'.repeat(43)}`,
      LINK_ID,
    );
    expect(delivery.settled()).toBe(false);
    expect(h.signals.emit).not.toHaveBeenCalled();

    delivery.resolve();
    await jest.advanceTimersByTimeAsync(0);
    expect(delivery.settled()).toBe(true);
    expect(h.signals.emit).not.toHaveBeenCalled();
  });

  it('INV-SEC-110 a delivery failure on the known path never reaches the caller and is signalled', async () => {
    const h = harness(async () => {
      await delay(DELIVERY_MS);
      throw new Error('mail provider unavailable');
    });
    const known = await timed(() => h.recovery.startRecovery(KNOWN));
    const unknown = await timed(() => h.recovery.startRecovery(UNKNOWN));

    expect(known).toEqual({
      kind: 'value',
      value: undefined,
      elapsedMs: LOOKUP_MS,
    });
    expect(unknown).toEqual(known);
    expect(h.signals.emit).toHaveBeenCalledTimes(1);
    expect(h.signals.emit).toHaveBeenCalledWith({
      signal: CEREMONY_SIGNALS.DELIVERY_FAILED,
      ceremony: 'PASSWORD_RECOVERY',
      reason: 'DELIVERY_FAILED',
      ref: LINK_ID,
    });
  });

  it('INV-SEC-110 an issue outage or a spent issue budget on the known path never reaches the caller', async () => {
    const outage = harness(slowDelivery);
    outage.issue.mockImplementation(async () => {
      await delay(ISSUE_MS);
      throw new Error('storage unavailable');
    });
    const spent = harness(slowDelivery);
    spent.issue.mockImplementation(async () => {
      await delay(ISSUE_MS);
      return null;
    });

    const afterOutage = await timed(() => outage.recovery.startRecovery(KNOWN));
    const afterSpent = await timed(() => spent.recovery.startRecovery(KNOWN));
    const unknown = await timed(() => spent.recovery.startRecovery(UNKNOWN));

    expect(afterOutage).toEqual(unknown);
    expect(afterSpent).toEqual(unknown);
    expect(unknown).toEqual({
      kind: 'value',
      value: undefined,
      elapsedMs: LOOKUP_MS,
    });
    expect(outage.signals.emit).toHaveBeenCalledWith({
      signal: CEREMONY_SIGNALS.ISSUE_REJECTED,
      ceremony: 'PASSWORD_RECOVERY',
      reason: 'STORAGE_UNAVAILABLE',
    });
    expect(spent.signals.emit).toHaveBeenCalledWith({
      signal: CEREMONY_SIGNALS.ISSUE_REJECTED,
      ceremony: 'PASSWORD_RECOVERY',
      reason: 'ISSUE_LIMIT',
    });
    expect(outage.provider.deliverLink).not.toHaveBeenCalled();
    expect(spent.provider.deliverLink).not.toHaveBeenCalled();
  });
});
