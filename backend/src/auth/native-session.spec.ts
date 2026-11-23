import { createHash, randomUUID } from 'node:crypto';
import {
  BadRequestException,
  ForbiddenException,
  ServiceUnavailableException,
  UnauthorizedException,
  ValidationPipe,
} from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import request = require('supertest');
import { BrightPathValidationPipe } from '../common/validation/brightpath-validation.pipe';
import { assertUnambiguousCredentials } from './bff-intake.gate';
import { NativeBindDto, NativeRevocationDto } from './dto/native-session.dto';
import { nativeCapabilityScope } from './native-capability-helper';
import {
  assertNativeChannel,
  NativeSessionChannelGuard,
} from './native-session-channel-guard';
import {
  DisabledNativeProviderSessionRevoker,
  NativeOnlineProviderRevoker,
  type NativeProviderSessionRevoker,
} from './native-provider-revocation-helper';
import { NativeSessionController } from './native-session.controller';
import {
  nativeDenied,
  nativeRevocationRefused,
  NativeSessionService,
} from './native-session.service';
import {
  isSessionRevoked,
  sessionIdFromPayload,
} from './session-tracking.helper';

// INV-CONC-023: the revoke-only capability is a one-use credential whose exact
// operation replays the committed REVOKED acknowledgement. It is not custody
// acceptance, which INV-SEC-022 governs.
//
// This spec proves the service/controller behaviour against a fake Prisma
// boundary that records every statement and answers with the row semantics the
// migration defines. SQL-level proofs (RLS, grants, hash-only storage, table
// shape) live in supabase/migrations/tests/f10_native_revocation_capability.test.mjs:
// backend jest must never read outside backend/.

type SessionRow = {
  id: string;
  user_id: string;
  tenant_id: string | null;
  session_token: string;
  is_active: boolean;
  ended_at: Date | null;
};

type RevocationRow = {
  session_id: string;
  tenant_id: string | null;
  user_id: string;
  provider_session_id: string;
  capability_hash: string;
  consumed_at: Date | null;
  provider_pending: boolean;
};

type Statement = { sql: string; values: unknown[] };

type TransportCall = {
  url: string;
  headers: Record<string, string>;
  credentials?: RequestCredentials;
  redirect?: RequestRedirect;
  cache?: RequestCache;
};

const tenantId = '10000000-0000-4000-8000-000000000001';
const userId = '20000000-0000-4000-8000-000000000001';
const providerSessionId = '30000000-0000-4000-8000-000000000001';
const scope = { tenantId, userId, providerSessionId };
const expiresAt = () => new Date(Date.now() + 3600000);
const digest = (capability: string) =>
  createHash('sha256').update(capability).digest('hex');

/** Rebuild the SQL with the positional placeholders Prisma would send. */
const statementOf = (
  strings: TemplateStringsArray,
  values: unknown[],
): Statement => ({
  sql: strings.reduce(
    (text, part, index) =>
      `${text}${part}${index < values.length ? `$${index + 1}` : ''}`,
    '',
  ),
  values,
});

/**
 * The Prisma boundary, faked. Every statement is recorded (so the test can
 * assert what the service sent) and answered with the same row semantics the
 * migration defines. A statement it does not recognise throws, so drift or a
 * removed guard clause cannot pass silently.
 */
class FakeSessionStore {
  readonly sessions: SessionRow[] = [];
  readonly revocations: RevocationRow[] = [];
  readonly statements: Statement[] = [];

  private readonly tx = {
    $executeRaw: async (strings: TemplateStringsArray, ...values: unknown[]) =>
      this.execute(statementOf(strings, values)),
    $queryRaw: async (strings: TemplateStringsArray, ...values: unknown[]) =>
      this.query(statementOf(strings, values)),
  };

  $transaction = async <T>(work: (tx: unknown) => Promise<T>): Promise<T> =>
    work(this.tx);

  user_sessions = {
    findMany: async (args: {
      where: {
        user_id: string;
        OR: Array<{ session_token: string | { in: string[] } }>;
      };
    }) => {
      const wanted = args.where.OR.flatMap((clause) =>
        typeof clause.session_token === 'string'
          ? [clause.session_token]
          : clause.session_token.in,
      );
      return this.sessions
        .filter(
          (row) =>
            row.user_id === args.where.user_id &&
            wanted.includes(row.session_token),
        )
        .map((row) => ({
          session_token: row.session_token,
          is_active: row.is_active,
          ended_at: row.ended_at,
        }));
    },
  };

  private async execute({ sql, values }: Statement): Promise<number> {
    this.statements.push({ sql, values });
    if (sql.includes('pg_advisory_xact_lock')) return 0;
    if (sql.includes('UPDATE public.user_sessions SET is_active = false')) {
      const [sessionId, wantedUser, wantedTenant, providerToken] =
        values as string[];
      const row = this.sessions.find(
        (candidate) =>
          candidate.id === sessionId &&
          candidate.user_id === wantedUser &&
          candidate.tenant_id === (wantedTenant ?? null) &&
          candidate.session_token === providerToken,
      );
      if (!row) return 0;
      row.is_active = false;
      row.ended_at = row.ended_at ?? new Date();
      return 1;
    }
    if (
      sql.includes('UPDATE public.native_session_revocations SET consumed_at')
    ) {
      const row = this.revocations.find(
        (candidate) => candidate.session_id === values[0],
      );
      if (!row) return 0;
      row.consumed_at = row.consumed_at ?? new Date();
      return 1;
    }
    if (
      sql.includes(
        'UPDATE public.native_session_revocations SET provider_pending = false',
      )
    ) {
      const row = this.revocations.find(
        (candidate) => candidate.session_id === values[0],
      );
      if (!row) return 0;
      row.provider_pending = false;
      return 1;
    }
    if (sql.includes('INSERT INTO public.native_session_revocations')) {
      const [sessionId, wantedTenant, wantedUser, providerToken, hash] =
        values as string[];
      const existing = this.revocations.find(
        (candidate) => candidate.session_id === sessionId,
      );
      if (existing) {
        // Rotation is only for a live row: a consumed capability is terminal.
        if (existing.consumed_at) return 0;
        existing.capability_hash = hash;
        return 1;
      }
      this.revocations.push({
        session_id: sessionId,
        tenant_id: wantedTenant ?? null,
        user_id: wantedUser,
        provider_session_id: providerToken,
        capability_hash: hash,
        consumed_at: null,
        provider_pending: true,
      });
      return 1;
    }
    throw new Error(`Unexpected statement: ${sql}`);
  }

  private async query({ sql, values }: Statement): Promise<unknown[]> {
    this.statements.push({ sql, values });
    if (
      sql.includes('SELECT id, is_active, ended_at FROM public.user_sessions')
    ) {
      const [wantedUser, providerToken, wantedTenant] = values as string[];
      return this.sessions
        .filter(
          (row) =>
            row.user_id === wantedUser &&
            row.session_token === providerToken &&
            row.tenant_id === (wantedTenant ?? null),
        )
        .map((row) => ({
          id: row.id,
          is_active: row.is_active,
          ended_at: row.ended_at,
        }));
    }
    if (sql.includes('INSERT INTO public.user_sessions')) {
      const [wantedUser, wantedTenant, providerToken] = values as string[];
      const existing = this.sessions.find(
        (row) =>
          row.user_id === wantedUser && row.session_token === providerToken,
      );
      if (existing) {
        // user_sessions_user_token_uniq is (user_id, session_token): only the
        // ON CONFLICT clause turns that into a typed refusal instead of a 500.
        if (!sql.includes('ON CONFLICT (user_id, session_token) DO NOTHING'))
          throw new Error('unique violation: user_sessions_user_token_uniq');
        return [];
      }
      const id = randomUUID();
      this.sessions.push({
        id,
        user_id: wantedUser,
        tenant_id: wantedTenant ?? null,
        session_token: providerToken,
        is_active: true,
        ended_at: null,
      });
      return [{ id }];
    }
    if (sql.includes('FROM public.native_session_revocations')) {
      const [sessionId, wantedUser, wantedTenant, providerToken] =
        values as string[];
      // Interpret the predicate exactly as written: a mutated tautology must
      // behave like the real one instead of being masked by the fake.
      const hashPredicate = /capability_hash = \$(\d+)/.exec(sql);
      if (!hashPredicate)
        throw new Error(`Unexpected capability predicate: ${sql}`);
      const requiredHash = values[Number(hashPredicate[1]) - 1];
      return this.revocations
        .filter(
          (row) =>
            row.session_id === sessionId &&
            row.user_id === wantedUser &&
            row.tenant_id === (wantedTenant ?? null) &&
            row.provider_session_id === providerToken &&
            row.capability_hash === requiredHash,
        )
        .map((row) => ({
          session_id: row.session_id,
          consumed_at: row.consumed_at,
          provider_pending: row.provider_pending,
        }));
    }
    throw new Error(`Unexpected statement: ${sql}`);
  }
}

const onlineTransport = (
  options: {
    status?: number;
    beforeCall?: () => void;
  } = {},
) => {
  const calls: TransportCall[] = [];
  const transport: typeof fetch = async (input, init) => {
    options.beforeCall?.();
    const headers = init?.headers;
    const normalized: Record<string, string> = {};
    if (
      headers !== undefined &&
      !(headers instanceof Headers) &&
      !Array.isArray(headers)
    )
      Object.assign(normalized, headers);
    calls.push({
      url: String(input),
      headers: normalized,
      credentials: init?.credentials,
      redirect: init?.redirect,
      cache: init?.cache,
    });
    return new Response(null, { status: options.status ?? 204 });
  };
  return { calls, transport };
};

const serviceWith = (store: FakeSessionStore, transport?: typeof fetch) =>
  new NativeSessionService(
    store as never,
    new NativeOnlineProviderRevoker(
      'https://identity.example.test',
      'fixture-public-key',
      transport ?? onlineTransport().transport,
    ),
  );

const isRevokedNow = (store: FakeSessionStore, issuedAt = 1) =>
  isSessionRevoked(
    store as never,
    userId,
    providerSessionId,
    issuedAt,
    tenantId,
  );

describe('F10 INV-CONC-023 native revocation capability', () => {
  it('logout cuts the durable session off before revoking the request token at the provider', async () => {
    const store = new FakeSessionStore();
    let cutoffAtCall: boolean | undefined;
    const { calls, transport } = onlineTransport({
      beforeCall: () => {
        cutoffAtCall = store.sessions[0]?.is_active;
      },
    });
    const service = serviceWith(store, transport);
    const bound = await service.bind(scope, expiresAt());

    await expect(
      service.logout(scope, bound.sessionId, 'request-access-token'),
    ).resolves.toEqual({ status: 'REVOKED', providerRevocation: 'REVOKED' });

    expect(cutoffAtCall).toBe(false);
    expect(store.sessions[0]).toMatchObject({ is_active: false });
    expect(store.sessions[0].ended_at).toBeInstanceOf(Date);
    expect(store.revocations[0].consumed_at).toBeInstanceOf(Date);
    expect(store.revocations[0].provider_pending).toBe(false);
    expect(calls).toHaveLength(1);
    expect(calls[0].url).toBe(
      'https://identity.example.test/auth/v1/logout?scope=local',
    );
    expect(calls[0].headers.Authorization).toBe('Bearer request-access-token');
    expect(calls[0].credentials).toBe('omit');
    expect(calls[0].redirect).toBe('error');
    expect(calls[0].cache).toBe('no-store');
    expect(await isRevokedNow(store)).toBe(true);
  });

  it('a refresh minted after the cutoff stays revoked and effect-time intent replay is denied', async () => {
    const store = new FakeSessionStore();
    const service = serviceWith(store);
    const bound = await service.bind(scope, expiresAt());
    const intent = { sessionId: providerSessionId };

    expect(await isRevokedNow(store, 1)).toBe(false);
    await service.logout(scope, bound.sessionId, 'request-access-token');

    // A later provider-issued iat must not outrun the exact provider-session fence.
    expect(
      await isSessionRevoked(
        store as never,
        userId,
        intent.sessionId,
        Date.now() / 1000 + 86400,
        tenantId,
      ),
    ).toBe(true);
    await expect(service.bind(scope, expiresAt())).rejects.toThrow(
      nativeDenied(),
    );
    expect(sessionIdFromPayload({ sid: providerSessionId })).toBe(
      providerSessionId,
    );
  });

  it('bind stores only the SHA-256 digest of the capability and rotates it', async () => {
    const store = new FakeSessionStore();
    const service = serviceWith(store);
    const first = await service.bind(scope, expiresAt());

    expect(store.revocations).toHaveLength(1);
    expect(store.revocations[0].capability_hash).toBe(
      digest(first.revocationCapability),
    );
    expect(JSON.stringify(store.statements)).not.toContain(
      first.revocationCapability,
    );
    expect(JSON.stringify(store.revocations)).not.toContain(
      first.revocationCapability,
    );

    const second = await service.bind(scope, expiresAt());
    expect(second.sessionId).toBe(first.sessionId);
    expect(store.revocations).toHaveLength(1);
    expect(store.revocations[0].capability_hash).toBe(
      digest(second.revocationCapability),
    );

    // The rotated-out capability is not authority and revokes nothing.
    await expect(
      service.revoke(scope, first.sessionId, first.revocationCapability),
    ).rejects.toThrow(nativeRevocationRefused());
    expect(await isRevokedNow(store)).toBe(false);
  });

  it('unknown, forged, mismatched session/principal/tenant/provider and cross-tenant logout are refused', async () => {
    const store = new FakeSessionStore();
    const { calls, transport } = onlineTransport();
    const service = serviceWith(store, transport);
    const bound = await service.bind(scope, expiresAt());
    const forged = `global.${randomUUID()}.${providerSessionId}.${'x'.repeat(43)}`;

    const attempts: Array<[typeof scope, string, string]> = [
      [scope, randomUUID(), bound.revocationCapability],
      [scope, bound.sessionId, forged],
      [
        { ...scope, userId: randomUUID() },
        bound.sessionId,
        bound.revocationCapability,
      ],
      [
        { ...scope, tenantId: randomUUID() },
        bound.sessionId,
        bound.revocationCapability,
      ],
      [
        { ...scope, providerSessionId: randomUUID() },
        bound.sessionId,
        bound.revocationCapability,
      ],
    ];
    for (const [candidate, sessionId, capability] of attempts)
      await expect(
        service.revoke(candidate, sessionId, capability),
      ).rejects.toThrow(nativeRevocationRefused());

    await expect(
      service.logout(
        { ...scope, tenantId: randomUUID() },
        bound.sessionId,
        'token',
      ),
    ).rejects.toBeInstanceOf(UnauthorizedException);
    expect(calls).toHaveLength(0);
    expect(store.sessions[0].is_active).toBe(true);
    expect(await isRevokedNow(store)).toBe(false);
  });

  it('a valid replay acknowledges the same cutoff without any further effect', async () => {
    const store = new FakeSessionStore();
    const { calls, transport } = onlineTransport();
    const service = serviceWith(store, transport);
    const bound = await service.bind(scope, expiresAt());
    const other = await service.bind(
      { ...scope, providerSessionId: randomUUID() },
      expiresAt(),
    );

    const first = await service.revoke(
      scope,
      bound.sessionId,
      bound.revocationCapability,
    );
    expect(first).toEqual({ status: 'REVOKED', providerRevocation: 'PENDING' });
    const cutoffWrites = store.statements.filter((entry) =>
      entry.sql.includes('UPDATE public.user_sessions'),
    ).length;
    const rowsBefore = JSON.stringify(store.revocations);

    await expect(
      service.revoke(scope, bound.sessionId, bound.revocationCapability),
    ).resolves.toEqual(first);

    expect(
      store.statements.filter((entry) =>
        entry.sql.includes('UPDATE public.user_sessions'),
      ),
    ).toHaveLength(cutoffWrites);
    expect(JSON.stringify(store.revocations)).toBe(rowsBefore);
    expect(
      store.sessions.find((row) => row.id === other.sessionId)?.is_active,
    ).toBe(true);
    expect(calls).toHaveLength(0);
  });

  it('SUPABASE_URL with a trailing slash still revokes online', async () => {
    // supabaseTokenSettings tolerates "https://host/" but BffProviderExchange
    // demanded the exact canonical origin, so an unnormalised value left every
    // online logout INDETERMINATE.
    const store = new FakeSessionStore();
    const { calls, transport } = onlineTransport();
    const service = new NativeSessionService(
      store as never,
      new NativeOnlineProviderRevoker(
        'https://identity.example.test/',
        'fixture-public-key',
        transport,
      ),
    );
    const bound = await service.bind(scope, expiresAt());

    await expect(
      service.logout(scope, bound.sessionId, 'request-access-token'),
    ).resolves.toEqual({ status: 'REVOKED', providerRevocation: 'REVOKED' });
    expect(calls).toHaveLength(1);
    expect(calls[0].url).toBe(
      'https://identity.example.test/auth/v1/logout?scope=local',
    );
    expect(await isRevokedNow(store)).toBe(true);
  });

  it('a session token tracked under another tenant is a typed refusal without leaking', async () => {
    // user_sessions_user_token_uniq is (user_id, session_token): the insert for a
    // different tenant must be a typed refusal, not a 500 that names the row.
    const store = new FakeSessionStore();
    const otherTenant = randomUUID();
    store.sessions.push({
      id: randomUUID(),
      user_id: userId,
      tenant_id: otherTenant,
      session_token: providerSessionId,
      is_active: true,
      ended_at: null,
    });
    const { calls, transport } = onlineTransport();
    const service = serviceWith(store, transport);

    await expect(service.bind(scope, expiresAt())).rejects.toThrow(
      nativeDenied(),
    );
    expect(store.sessions).toHaveLength(1);
    expect(store.sessions[0].tenant_id).toBe(otherTenant);
    expect(store.revocations).toHaveLength(0);
    expect(calls).toHaveLength(0);
  });

  it('a provider failure remains INDETERMINATE while the cutoff commits', async () => {
    const store = new FakeSessionStore();
    const { transport } = onlineTransport({ status: 503 });
    const service = serviceWith(store, transport);
    const bound = await service.bind(scope, expiresAt());

    const failure = await service.logout(scope, bound.sessionId, 'token').then(
      () => null,
      (error: unknown) => error,
    );
    expect(failure).toBeInstanceOf(ServiceUnavailableException);
    expect(
      failure instanceof ServiceUnavailableException
        ? failure.getResponse()
        : null,
    ).toMatchObject({ status: 'INDETERMINATE', providerRevocation: 'PENDING' });
    expect(store.sessions[0].is_active).toBe(false);
    expect(store.revocations[0].consumed_at).toBeInstanceOf(Date);
    expect(store.revocations[0].provider_pending).toBe(true);

    await expect(
      service.revoke(scope, bound.sessionId, bound.revocationCapability),
    ).resolves.toEqual({ status: 'REVOKED', providerRevocation: 'PENDING' });
  });

  it('cookie plus Bearer, and a capability channel under principal B, are rejected', () => {
    expect(() =>
      assertNativeChannel(
        { authorization: 'Bearer B', cookie: '__Host-bp_session=fixture' },
        false,
      ),
    ).toThrow(nativeDenied());
    expect(() =>
      assertNativeChannel({ authorization: 'Bearer B' }, true),
    ).toThrow(nativeRevocationRefused());
    expect(() => assertNativeChannel({ cookie: 'other=value' }, true)).toThrow(
      nativeRevocationRefused(),
    );
    expect(assertNativeChannel({}, true)).toBeNull();
    expect(() =>
      assertUnambiguousCredentials({
        authorization: 'Bearer B',
        cookie: '__Host-bp_session=fixture',
      }),
    ).toThrow(new ForbiddenException('Ambiguous credentials'));
  });

  it('the validated DTO rejects a bare session id and extra authority fields', async () => {
    const pipe = new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    });
    const meta = { type: 'body' as const, metatype: NativeRevocationDto };
    const store = new FakeSessionStore();
    const service = serviceWith(store);
    const bound = await service.bind(scope, expiresAt());

    const valid: NativeRevocationDto = await pipe.transform(
      { sessionId: bound.sessionId, capability: bound.revocationCapability },
      meta,
    );
    expect(nativeCapabilityScope(valid.capability)).toEqual(scope);
    await expect(
      pipe.transform({ sessionId: randomUUID() }, meta),
    ).rejects.toBeInstanceOf(BadRequestException);
    await expect(
      pipe.transform(
        {
          ...scope,
          sessionId: randomUUID(),
          capability: 'x'.repeat(43),
          role: 'admin',
        },
        meta,
      ),
    ).rejects.toBeInstanceOf(BadRequestException);
    const bindBody: NativeBindDto = await pipe.transform(
      {},
      { type: 'body', metatype: NativeBindDto },
    );
    expect(bindBody.protocolVersion).toBeUndefined();
  });

  it('public HTTP revocation validates channel, DTO, acknowledgement and throttle', async () => {
    const revoke = jest
      .fn()
      .mockResolvedValue({ status: 'REVOKED', providerRevocation: 'PENDING' });
    const moduleRef = await Test.createTestingModule({
      imports: [
        ThrottlerModule.forRoot([{ name: 'long', ttl: 60000, limit: 100 }]),
      ],
      controllers: [NativeSessionController],
      providers: [
        NativeSessionChannelGuard,
        {
          provide: NativeSessionService,
          useValue: { revoke, bind: jest.fn(), logout: jest.fn() },
        },
        { provide: APP_GUARD, useClass: ThrottlerGuard },
      ],
    }).compile();
    const app = moduleRef.createNestApplication();
    app.useGlobalPipes(new BrightPathValidationPipe());
    await app.init();
    try {
      const capability = `${tenantId}.${userId}.${providerSessionId}.${'A'.repeat(43)}`;
      const sessionId = randomUUID();
      const body = { sessionId, capability };
      const path = '/auth/native/session/revoke';

      await request(app.getHttpServer()).post(path).send({}).expect(400);
      await request(app.getHttpServer())
        .post(path)
        .send({ sessionId })
        .expect(400);
      await request(app.getHttpServer())
        .post(path)
        .send({ sessionId, capability: 'malformed' })
        .expect(400);
      // Capability-only route: an Authorization header or portal Cookie is a
      // refused channel, answered as a typed 400 rather than an auth challenge.
      const bearer = await request(app.getHttpServer())
        .post(path)
        .set('Authorization', 'Bearer principal-B')
        .send(body)
        .expect(400);
      expect(bearer.body).toMatchObject({ code: 'NATIVE_REVOCATION_REFUSED' });
      await request(app.getHttpServer())
        .post(path)
        .set('Cookie', 'principal=B')
        .send(body)
        .expect(400);

      const first = await request(app.getHttpServer())
        .post(path)
        .send(body)
        .expect(200);
      expect(first.body).toEqual({
        status: 'REVOKED',
        providerRevocation: 'PENDING',
      });
      expect(first.headers['cache-control']).toMatch(/no-store/);
      expect(revoke).toHaveBeenCalledWith(scope, sessionId, capability);
      const replay = await request(app.getHttpServer())
        .post(path)
        .send(body)
        .expect(200);
      expect(replay.body).toEqual(first.body);

      let status;
      for (let attempt = 0; attempt < 10; attempt++)
        status = (await request(app.getHttpServer()).post(path).send(body))
          .status;
      expect(status).toBe(429);
    } finally {
      await app.close();
    }
  });

  it('NOT_PROVEN (deferred provider revocation mechanism undecided: ADR-012 7.1)', async () => {
    const deferred: NativeProviderSessionRevoker =
      new DisabledNativeProviderSessionRevoker();
    expect(await deferred.revoke({ ...scope, sessionId: randomUUID() })).toBe(
      'PROVIDER_REVOCATION_UNAVAILABLE',
    );
    const store = new FakeSessionStore();
    const { calls, transport } = onlineTransport();
    const service = serviceWith(store, transport);
    const bound = await service.bind(scope, expiresAt());

    await expect(
      service.revoke(scope, bound.sessionId, bound.revocationCapability),
    ).resolves.toEqual({ status: 'REVOKED', providerRevocation: 'PENDING' });
    // Online provider revocation is not attempted from the deferred path.
    expect(calls).toHaveLength(0);
  });
});
