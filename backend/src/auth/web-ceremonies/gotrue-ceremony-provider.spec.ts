/**
 * Feature 42 FR-001 / US-05.3 / OWNER-IDENTITY-001 Option A: the production
 * provider path for emailed recovery and initial-password links.
 *
 * Covers, against the real provider class and the real ceremony helper:
 *  - success: the admin API sets the password with the service-role key and the
 *    link is mailed through the one email operation;
 *  - provider failure: one generic ceremony-unavailable error, no provider text,
 *    password or address in it;
 *  - replay: a completed link is single-use — a second completion of the same
 *    intent reconciles and never writes the password again;
 *  - expired link: refused generically and no provider call is made.
 */
import { ceremonyDigest, createCeremonyToken } from './ceremony-digest.helper';
import { providerRequestPrincipal } from '../provider-principal-request.helper';
import type { LinkCeremony } from './ceremony-catalogue';
import {
  linkLifetimeMs,
  type WebCeremonyLimits,
} from './ceremony-limits.config';
import { RecoveryCeremony } from './recovery-ceremony.helper';
import type { LinkClaim } from './ceremony-link.store';
import {
  GoTrueCeremonyProvider,
  type CeremonyProviderConfig,
} from './gotrue-ceremony-provider.helper';
import type {
  CeremonyLinkMail,
  CeremonyLinkMailPort,
} from './ceremony-link-mailer.helper';
import type { MfaTokenValidator } from './gotrue-mfa-provider.helper';

/** Configured values for this suite (the store reads no constant, FR-013). */
const LIMITS: WebCeremonyLimits = {
  recoveryLinkMs: 1800 * 1000,
  setupLinkMs: 259200 * 1000,
  issueLimit: 3,
  issueWindowMs: 3600 * 1000,
  claimAttempts: 3,
  verifyLimit: 3,
  verifyWindowMs: 900 * 1000,
};

const ORIGIN = 'https://auth.example.test';
const PORTAL = 'https://portal.example.test';
const USER = '5e1f000d-0000-4000-8000-000000000001';
const EMAIL = 'person@example.test';
const PASSWORD = 'Str0ng!Passw0rd';
const SERVICE_ROLE = 'service-role-key';
const ISSUANCE = '3f1c0a9e-1b2c-4d5e-8f90-112233445566';
const NOW = 1_800_000_000_000;

const custody = { capture: jest.fn() } as never;
const validator = {
  validateProviderAccessToken: jest.fn(),
} as MfaTokenValidator;

function reply(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  });
}

function provider(transport: jest.Mock, config: CeremonyProviderConfig) {
  return new GoTrueCeremonyProvider(
    ORIGIN,
    'anon-key',
    custody,
    validator,
    config,
    transport as never,
  );
}

function mailPort(): CeremonyLinkMailPort & { sendLink: jest.Mock } {
  return { sendLink: jest.fn().mockResolvedValue(undefined) } as never;
}

const userRead = (email: unknown = EMAIL) => reply({ id: USER, email });

describe('GoTrueCeremonyProvider.setPassword', () => {
  it('sets the password through the admin API with the service-role key', async () => {
    const transport = jest.fn().mockResolvedValue(reply({ id: USER }));
    await expect(
      provider(transport, {
        serviceRoleKey: SERVICE_ROLE,
        mail: mailPort(),
      }).setPassword(USER, PASSWORD),
    ).resolves.toBeUndefined();
    expect(transport).toHaveBeenCalledTimes(1);
    const [url, init] = transport.mock.calls[0] as [string, RequestInit];
    expect(url).toBe(`${ORIGIN}/auth/v1/admin/users/${USER}`);
    expect(providerRequestPrincipal(init)).toEqual({ userId: USER });
    expect(init.method).toBe('PUT');
    expect(init.redirect).toBe('error');
    expect(init.cache).toBe('no-store');
    expect(init.credentials).toBe('omit');
    expect(init.headers).toMatchObject({
      apikey: SERVICE_ROLE,
      Authorization: `Bearer ${SERVICE_ROLE}`,
    });
    expect(JSON.parse(String(init.body))).toEqual({ password: PASSWORD });
  });

  it('answers one generic error for every provider refusal and discloses nothing', async () => {
    const refusals = [
      reply({ msg: 'user_not_found for ' + EMAIL }, 404),
      reply({ msg: 'internal' }, 500),
      new Response('not json', { status: 200 }),
    ];
    for (const failure of refusals) {
      const error = await provider(jest.fn().mockResolvedValue(failure), {
        serviceRoleKey: SERVICE_ROLE,
        mail: mailPort(),
      })
        .setPassword(USER, PASSWORD)
        .catch((e) => e as { response?: { code?: string; message?: string } });
      expect(error.response?.code).toBe('AUTH.CEREMONY.UNAVAILABLE');
      expect(JSON.stringify(error)).not.toContain(EMAIL);
      expect(JSON.stringify(error)).not.toContain(PASSWORD);
      expect(JSON.stringify(error)).not.toContain('user_not_found');
    }
    await expect(
      provider(
        jest.fn().mockRejectedValue(new Error('ECONNREFUSED ' + ORIGIN)),
        {
          serviceRoleKey: SERVICE_ROLE,
          mail: mailPort(),
        },
      ).setPassword(USER, PASSWORD),
    ).rejects.toMatchObject({
      response: { code: 'AUTH.CEREMONY.UNAVAILABLE' },
    });
  });

  it('refuses an unbounded reply and missing configuration without calling out', async () => {
    const oversized = new Response(
      JSON.stringify({ pad: 'x'.repeat(300_000) }),
      {
        status: 200,
        headers: { 'content-type': 'application/json' },
      },
    );
    const transport = jest.fn().mockResolvedValue(oversized);
    await expect(
      provider(transport, {
        serviceRoleKey: SERVICE_ROLE,
        mail: mailPort(),
      }).setPassword(USER, PASSWORD),
    ).rejects.toMatchObject({
      response: { code: 'AUTH.CEREMONY.UNAVAILABLE' },
    });

    const unused = jest.fn();
    for (const config of [
      { serviceRoleKey: '', mail: mailPort() },
      { serviceRoleKey: SERVICE_ROLE, mail: mailPort() },
    ]) {
      const invalidUser = config.serviceRoleKey === '' ? USER : 'not-a-user-id';
      await expect(
        provider(unused, config).setPassword(invalidUser, PASSWORD),
      ).rejects.toMatchObject({
        response: { code: 'AUTH.CEREMONY.UNAVAILABLE' },
      });
      await expect(
        provider(unused, config).setPassword(USER, 'x'.repeat(1025)),
      ).rejects.toMatchObject({
        response: { code: 'AUTH.CEREMONY.UNAVAILABLE' },
      });
    }
    expect(unused).not.toHaveBeenCalled();
  });
});

describe('GoTrueCeremonyProvider.deliverLink', () => {
  const url = `${PORTAL}/auth/recovery#token=${'A'.repeat(43)}`;

  it('mails the link to the provider address of the identity, never caller input', async () => {
    const mail = mailPort();
    const transport = jest.fn().mockResolvedValue(userRead());
    await provider(transport, {
      serviceRoleKey: SERVICE_ROLE,
      mail,
    }).deliverLink(USER, 'RECOVERY', url, ISSUANCE);
    expect(mail.sendLink).toHaveBeenCalledWith({
      to: EMAIL,
      purpose: 'RECOVERY',
      url,
      issuanceId: ISSUANCE,
    });
    const [readUrl, readInit] = transport.mock.calls[0] as [
      string,
      RequestInit,
    ];
    expect(readUrl).toBe(`${ORIGIN}/auth/v1/admin/users/${USER}`);
    expect(readInit.method).toBe('GET');
  });

  it('refuses when the identity has no usable provider address, sending nothing', async () => {
    for (const body of [
      reply({ id: USER }),
      userRead('not-an-email'),
      userRead(42),
    ]) {
      const mail = mailPort();
      await expect(
        provider(jest.fn().mockResolvedValue(body), {
          serviceRoleKey: SERVICE_ROLE,
          mail,
        }).deliverLink(USER, 'SETUP', url, ISSUANCE),
      ).rejects.toMatchObject({
        response: { code: 'AUTH.CEREMONY.UNAVAILABLE' },
      });
      expect(mail.sendLink).not.toHaveBeenCalled();
    }
  });

  it('rejects a substituted destination, a wrong purpose and an unknown identity', async () => {
    const transport = jest.fn();
    const p = provider(transport, {
      serviceRoleKey: SERVICE_ROLE,
      mail: mailPort(),
    });
    for (const [userId, purpose, target, issuanceId] of [
      [
        USER,
        'RECOVERY',
        'http://portal.example.test/auth/recovery#token=x',
        ISSUANCE,
      ],
      [
        USER,
        'RECOVERY',
        `https://portal.example.test/${'a'.repeat(2100)}`,
        ISSUANCE,
      ],
      [USER, 'RECOVERY', url, 'not-a-issuance-id'],
      [USER, 'RECOVERY', url, undefined],
      [USER, 'RESET', url, ISSUANCE],
      ['not-a-user-id', 'RECOVERY', url, ISSUANCE],
    ] as const) {
      await expect(
        p.deliverLink(
          userId,
          purpose as 'RECOVERY',
          target,
          issuanceId as string,
        ),
      ).rejects.toMatchObject({
        response: { code: 'AUTH.CEREMONY.UNAVAILABLE' },
      });
    }
    expect(transport).not.toHaveBeenCalled();
  });

  it('propagates a delivery refusal to the caller, which records DELIVERY_FAILED', async () => {
    const mail = mailPort();
    mail.sendLink.mockRejectedValue(new Error('Ceremony link delivery failed'));
    await expect(
      provider(jest.fn().mockResolvedValue(userRead()), {
        serviceRoleKey: SERVICE_ROLE,
        mail,
      }).deliverLink(USER, 'RECOVERY', url, ISSUANCE),
    ).rejects.toThrow('Ceremony link delivery failed');
  });
});

/** Faithful-enough double of CeremonyLinkStore's contract; its own spec pins the SQL. */
class MemoryLinks {
  private readonly rows = new Map<
    string,
    {
      id: string;
      purpose: 'RECOVERY' | 'SETUP';
      origin: string;
      expiresAt: number;
      consumedAt: number | null;
      intent: string | null;
      completedIntent: string | null;
      attempts: number;
    }
  >();

  private issued = 0;

  private static key(ceremony: LinkCeremony, token: string) {
    return ceremonyDigest(
      `link:${ceremony === 'PASSWORD_RECOVERY' ? 'RECOVERY' : 'SETUP'}`,
      token,
    );
  }

  async issue(
    userId: string,
    ceremony: LinkCeremony,
    origin: string,
    nowMs: number,
  ) {
    void userId;
    const token = createCeremonyToken();
    this.issued += 1;
    // A real store issues gen_random_uuid(); the provider only accepts that shape.
    const id = `00000000-0000-4000-8000-${String(this.issued).padStart(12, '0')}`;
    this.rows.set(MemoryLinks.key(ceremony, token), {
      id,
      purpose: ceremony === 'PASSWORD_RECOVERY' ? 'RECOVERY' : 'SETUP',
      origin,
      expiresAt: nowMs + linkLifetimeMs(ceremony, LIMITS),
      consumedAt: null,
      intent: null,
      completedIntent: null,
      attempts: 0,
    });
    return { token, linkId: id };
  }

  async claim(
    ceremony: LinkCeremony,
    token: string,
    origin: string,
    intentId: string,
    nowMs: number,
  ): Promise<LinkClaim> {
    const row = this.rows.get(MemoryLinks.key(ceremony, token));
    if (!row) return { outcome: 'INVALID', reason: 'UNKNOWN_LINK' };
    if (row.consumedAt !== null) {
      return row.completedIntent === intentId
        ? { outcome: 'REPLAYED', linkId: row.id }
        : { outcome: 'INVALID', linkId: row.id, reason: 'ALREADY_USED' };
    }
    if (row.origin !== origin)
      return { outcome: 'INVALID', linkId: row.id, reason: 'ORIGIN_MISMATCH' };
    if (row.expiresAt <= nowMs)
      return { outcome: 'INVALID', linkId: row.id, reason: 'EXPIRED' };
    row.attempts += 1;
    row.intent = intentId;
    return {
      outcome: 'CLAIMED',
      linkId: row.id,
      userId: USER,
      generation: row.attempts,
    };
  }

  async complete(
    linkId: string,
    intentId: string,
    nowMs: number,
  ): Promise<boolean> {
    for (const row of this.rows.values()) {
      if (
        row.id === linkId &&
        row.consumedAt === null &&
        row.intent === intentId
      ) {
        row.consumedAt = nowMs;
        row.completedIntent = intentId;
        return true;
      }
    }
    return false;
  }

  async failClaim(): Promise<void> {}
}

describe('recovery ceremony through the production provider (single use)', () => {
  function harness() {
    const clock = { now: NOW };
    const mail = mailPort();
    const transport = jest.fn(async (_url: string, init: RequestInit) =>
      init.method === 'GET' ? userRead() : reply({ id: USER }),
    );
    const links = new MemoryLinks();
    const sessions = { revokeAll: jest.fn().mockResolvedValue(undefined) };
    const ceremony = () =>
      new RecoveryCeremony({
        db: { $queryRaw: jest.fn().mockResolvedValue([{ id: USER }]) },
        links: links as never,
        provider: provider(transport, { serviceRoleKey: SERVICE_ROLE, mail }),
        sessions,
        revokeBearerSessions: jest.fn().mockResolvedValue({}),
        revokeProviderSessions: jest.fn().mockResolvedValue(0),
        reconcileProviderSessions: jest.fn().mockResolvedValue(0),
        signals: { emit: jest.fn() },
        origin: PORTAL,
        now: () => clock.now,
      });
    const writes = () =>
      transport.mock.calls.filter(
        ([, init]) => (init as RequestInit).method === 'PUT',
      ).length;
    return { clock, mail, sessions, ceremony, writes };
  }

  // startRecovery detaches delivery; give the queued work its turn.
  const settle = () => new Promise((resolve) => setImmediate(resolve));

  const tokenFrom = (mail: CeremonyLinkMail) => {
    const found = /#token=([A-Za-z0-9_-]{43})/.exec(mail.url);
    if (!found) throw new Error('no token in the delivered link');
    return found[1];
  };

  async function delivered(h: ReturnType<typeof harness>) {
    await h.ceremony().startRecovery(EMAIL);
    await settle();
    expect(h.mail.sendLink).toHaveBeenCalledTimes(1);
    return tokenFrom(h.mail.sendLink.mock.calls[0][0] as CeremonyLinkMail);
  }

  it('mails one link, sets the password once, and never replays the write', async () => {
    const h = harness();
    const token = await delivered(h);
    const mail = h.mail.sendLink.mock.calls[0][0] as CeremonyLinkMail;
    expect(mail.to).toBe(EMAIL);
    expect(mail.purpose).toBe('RECOVERY');
    expect(mail.url.startsWith(`${PORTAL}/auth/recovery#token=`)).toBe(true);

    await h
      .ceremony()
      .complete('PASSWORD_RECOVERY', token, PASSWORD, 'intent-1', PORTAL);
    expect(h.writes()).toBe(1);
    expect(h.sessions.revokeAll).toHaveBeenCalledWith(USER);

    // The exact lost-response replay reconciles: no second password write.
    await h
      .ceremony()
      .complete('PASSWORD_RECOVERY', token, PASSWORD, 'intent-1', PORTAL);
    expect(h.writes()).toBe(1);

    // A different intent on a spent link is the generic invalid link.
    await expect(
      h
        .ceremony()
        .complete('PASSWORD_RECOVERY', token, PASSWORD, 'intent-2', PORTAL),
    ).rejects.toMatchObject({
      response: { code: 'AUTH.CEREMONY.LINK_INVALID' },
    });
    expect(h.writes()).toBe(1);
  });

  it('refuses an expired link generically and never calls the provider', async () => {
    const h = harness();
    const token = await delivered(h);
    h.clock.now = NOW + linkLifetimeMs('PASSWORD_RECOVERY', LIMITS) + 1;
    await expect(
      h
        .ceremony()
        .complete('PASSWORD_RECOVERY', token, PASSWORD, 'intent-9', PORTAL),
    ).rejects.toMatchObject({
      response: { code: 'AUTH.CEREMONY.LINK_INVALID' },
    });
    expect(h.writes()).toBe(0);
    expect(h.sessions.revokeAll).not.toHaveBeenCalled();
  });

  it('refuses a link presented from another origin', async () => {
    const h = harness();
    const token = await delivered(h);
    await expect(
      h
        .ceremony()
        .complete(
          'PASSWORD_RECOVERY',
          token,
          PASSWORD,
          'intent-3',
          'https://evil.test',
        ),
    ).rejects.toMatchObject({
      response: { code: 'AUTH.CEREMONY.LINK_INVALID' },
    });
    expect(h.writes()).toBe(0);
  });
});
