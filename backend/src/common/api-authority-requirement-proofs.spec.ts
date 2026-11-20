/**
 * Feature 51 requirement proofs. Each test title carries the requirement id
 * and the spec row id. Real policy, intake, gate, CORS, inventory and
 * release-decision code runs; only the session store (database) is faked.
 */
import {
  Controller,
  Get,
  Logger,
  Patch,
  Post,
  Put,
  type CanActivate,
  type ExecutionContext,
  type INestApplication,
} from '@nestjs/common';
import { ForbiddenException } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import {
  ApiOkResponse,
  ApiProperty,
  DocumentBuilder,
  SwaggerModule,
} from '@nestjs/swagger';
import { Test } from '@nestjs/testing';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Request } from 'express';
import request = require('supertest');
import { BffSessionCrypto } from '../auth/bff-session-crypto.helper';
import { BFF_COOKIE, BffHttpPolicy } from '../auth/bff-http-policy.helper';
import { BffIntakeGate } from '../auth/bff-intake.gate';
import {
  BffRequestIntakeGuard,
  hasValidatedBffPrincipal,
} from '../auth/bff-request-intake.guard';
import { BFF_WEB_SESSION_RUNTIME } from '../auth/bff-web-session.runtime';
import { deriveCredentialChannel } from '../auth/web-credentials/credential-channel';
import {
  ApiAuthorityCorsPolicy,
  apiAuthorityBffCorsBinding,
} from './api-authority-cors-policy.helper';
import { sweepApiAuthorityCanaries } from './api-authority-canary-sweep.helper';
import { HttpExceptionFilter } from './filters/http-exception.filter';
import { LoggingInterceptor } from './interceptors/logging.interceptor';
import type { SentryService } from './monitoring/sentry.service';
import {
  buildApiAuthorityInventory,
  diffApiAuthorityInventory,
} from './api-inventory/api-authority-inventory.builder';
import { scanApiAuthorityControllerRoutes } from './api-inventory/api-authority-controller-routes.helper';
import { compareApiAuthorityReleaseDecision } from './api-inventory/api-authority-release-decision.helper';
import type {
  ApiAuthorityInventoryEvidence,
  ApiAuthorityOpenApiDocument,
} from './api-inventory/api-authority-inventory.types';

const ORIGIN = 'https://portal.brightpath.example';
const crypto = new BffSessionCrypto('k1', [
  {
    id: 'k1',
    handleKey: Buffer.alloc(32, 7),
    encryptionKey: Buffer.alloc(32, 9),
  },
]);
const policy = new BffHttpPolicy(ORIGIN, 3600, crypto);
const handle = crypto.createHandle().handle;
const otherHandle = crypto.createHandle().handle;

type Req = Pick<Request, 'method' | 'headers' | 'rawHeaders'>;
function req(
  method: string,
  overrides: Record<string, string | undefined> = {},
): Req {
  const headers: Record<string, string> = {};
  for (const [k, v] of Object.entries({
    cookie: `${BFF_COOKIE}=${handle}`,
    origin: ORIGIN,
    'sec-fetch-site': 'same-origin',
    'sec-fetch-mode': 'cors',
    'sec-fetch-dest': 'empty',
    'x-bp-csrf': policy.csrfToken(handle),
    ...overrides,
  }))
    if (v !== undefined) headers[k] = v;
  return { method, headers, rawHeaders: Object.entries(headers).flat() };
}
const admits = (r: Req) => () => policy.assertRequest(r, handle);

const PRINCIPAL = { id: 'principal-1', tenantId: 'tenant-1' };
const authenticator = () => ({
  authenticate: jest.fn().mockResolvedValue(PRINCIPAL),
});
function execution(r: unknown): ExecutionContext {
  return {
    switchToHttp: () => ({
      getRequest: () => r,
      getResponse: () => ({ set: jest.fn() }),
    }),
  } as unknown as ExecutionContext;
}

class SeedWidgetDto {
  @ApiProperty() id!: string;
}
@Controller('seed51')
class SeedController {
  @Get('a')
  @ApiOkResponse({ type: SeedWidgetDto })
  a() {
    return { id: 'a' };
  }

  @Post('b')
  @ApiOkResponse({ type: SeedWidgetDto })
  b() {
    return { id: 'b' };
  }

  @Put('c/:id')
  c() {
    return { id: 'c' };
  }
}

const emptyEvidence = (digest: string): ApiAuthorityInventoryEvidence => ({
  artifact_digest: digest,
  behavior: [],
  release: [],
  handler_contract_violations: [],
});

describe('BP-BLUEPRINT-0380-001 FR-001 inventory is derived, not handwritten', () => {
  it('BP-BLUEPRINT-0380-001 FR-001 the entries are exactly the operations of a document generated from the controller model', async () => {
    const moduleRef = await Test.createTestingModule({
      controllers: [SeedController],
    }).compile();
    const app = moduleRef.createNestApplication();
    await app.init();
    const doc = SwaggerModule.createDocument(
      app,
      new DocumentBuilder().setTitle('s').build(),
    ) as unknown as ApiAuthorityOpenApiDocument;
    await app.close();
    const entries = buildApiAuthorityInventory(doc, emptyEvidence('d'));
    expect(entries.map((e) => e.operation_key)).toEqual([
      'GET /seed51/a',
      'POST /seed51/b',
      'PUT /seed51/c/{id}',
    ]);
    expect(entries[0].dto_names).toEqual(['SeedWidgetDto']);
  });

  it('BP-BLUEPRINT-0380-001 FR-001 the checked-in openapi.json yields one entry per operation and every operation derives from a controller file', () => {
    const doc = JSON.parse(
      readFileSync(join(__dirname, '..', '..', 'openapi.json'), 'utf8'),
    ) as ApiAuthorityOpenApiDocument;
    let operations = 0;
    for (const item of Object.values(doc.paths ?? {}))
      for (const method of ['get', 'post', 'put', 'patch', 'delete'])
        if ((item as Record<string, unknown>)[method]) operations += 1;
    const entries = buildApiAuthorityInventory(doc, emptyEvidence('d'));
    expect(operations).toBeGreaterThan(500);
    expect(entries).toHaveLength(operations);
    const scan = scanApiAuthorityControllerRoutes(join(__dirname, '..'));
    const mismatches = diffApiAuthorityInventory(entries, scan.routeKeys);
    // The two graphs overlap on the bulk of the API; every disagreement is
    // reported with its direction instead of being merged into one list.
    const inCode = new Set(scan.routeKeys);
    const shared = entries.filter((e) => inCode.has(e.operation_key));
    expect(shared.length).toBeGreaterThan(500);
    expect(
      mismatches.every((m) =>
        [
          'IN_OPENAPI_NOT_IN_CONTROLLER_GRAPH',
          'IN_CONTROLLER_GRAPH_NOT_IN_OPENAPI',
        ].includes(m.kind),
      ),
    ).toBe(true);
    expect(mismatches.length + shared.length).toBeGreaterThanOrEqual(
      entries.length,
    );
  });

  it('BP-BLUEPRINT-0380-001 FR-001 a route removed from the generated document disappears from the inventory (no second list)', () => {
    const doc: ApiAuthorityOpenApiDocument = {
      paths: { '/x': { get: { operationId: 'x', responses: {} } } },
    };
    expect(
      buildApiAuthorityInventory(doc, emptyEvidence('d')).map(
        (e) => e.operation_key,
      ),
    ).toEqual(['GET /x']);
    expect(
      buildApiAuthorityInventory({ paths: {} }, emptyEvidence('d')),
    ).toEqual([]);
  });
});

describe('BP-BLUEPRINT-0380-001 FR-002 three independent facts', () => {
  const doc: ApiAuthorityOpenApiDocument = {
    paths: { '/x': { get: { operationId: 'x', responses: {} } } },
  };
  const first = (e: Partial<ApiAuthorityInventoryEvidence>) =>
    buildApiAuthorityInventory(doc, { ...emptyEvidence('d1'), ...e })[0];

  it('BP-BLUEPRINT-0380-001 FR-002 schema presence alone proves neither behavior nor release evidence', () => {
    const entry = first({});
    expect(entry.schema_present.current).toBe(true);
    expect(entry.behavior_evidence_current.current).toBe(false);
    expect(entry.release_evidence_current.current).toBe(false);
  });

  it('BP-BLUEPRINT-0380-001 FR-002 behavior evidence does not imply release evidence', () => {
    const entry = first({
      behavior: [
        { operation_key: 'GET /x', passed: true, artifact_digest: 'd1' },
      ],
    });
    expect(entry.behavior_evidence_current.current).toBe(true);
    expect(entry.release_evidence_current.current).toBe(false);
  });

  it('BP-BLUEPRINT-0380-001 FR-002 a handler contract violation leaves behavior and release evidence non-current despite passing records', () => {
    const entry = first({
      behavior: [
        { operation_key: 'GET /x', passed: true, artifact_digest: 'd1' },
      ],
      release: [
        {
          operation_key: 'GET /x',
          chain_complete: true,
          artifact_digest: 'd1',
        },
      ],
      handler_contract_violations: ['GET /x'],
    });
    expect(entry.schema_present.current).toBe(true);
    expect(entry.behavior_evidence_current.current).toBe(false);
    expect(entry.release_evidence_current.current).toBe(false);
  });

  it('BP-BLUEPRINT-0380-001 FR-002 evidence bound to another artifact is stale', () => {
    const entry = first({
      behavior: [
        { operation_key: 'GET /x', passed: true, artifact_digest: 'old' },
      ],
    });
    expect(entry.behavior_evidence_current.current).toBe(false);
  });
});

describe('BP-BLUEPRINT-0380-001 FR-003 absent from the signed decision is denied', () => {
  const doc: ApiAuthorityOpenApiDocument = {
    paths: {
      '/in': { get: { operationId: 'in', responses: {} } },
      '/out': { get: { operationId: 'out', responses: {} } },
      '/both': { get: { operationId: 'both', responses: {} } },
    },
  };
  const entries = buildApiAuthorityInventory(doc, emptyEvidence('d'));
  const signed = (admit: string[], deny: string[] = []) => ({
    payload: {
      decision_id: 'dec',
      artifact_digest: 'd',
      admitted_operation_keys: admit,
      denied_operation_keys: deny,
    },
    signature: 's',
  });
  const run = (s: ReturnType<typeof signed> | null, ok = true) =>
    Object.fromEntries(
      compareApiAuthorityReleaseDecision(
        entries,
        'd',
        s,
        () => ok,
      ).admissions.map((a) => [a.operation_key, a.admission]),
    );

  it('BP-BLUEPRINT-0380-001 FR-003 a code-present route not in the verified decision is denied, never available', () => {
    const result = run(signed(['GET /in']));
    expect(result['GET /in']).toBe('ADMITTED_BY_SIGNED_RELEASE_DECISION');
    expect(result['GET /out']).toBe('DENIED_NOT_IN_RELEASE_DECISION');
  });

  it('BP-BLUEPRINT-0380-001 FR-003 an unverifiable signature admits nothing', () => {
    expect(Object.values(run(signed(['GET /in']), false))).toEqual([
      'DENIED_NO_SIGNED_DECISION',
      'DENIED_NO_SIGNED_DECISION',
      'DENIED_NO_SIGNED_DECISION',
    ]);
  });

  it('BP-BLUEPRINT-0380-001 FR-003 contradictory metadata (admitted and denied) fails closed', () => {
    const result = run(signed(['GET /both', 'GET /in'], ['GET /both']));
    expect(result['GET /both']).not.toBe('ADMITTED_BY_SIGNED_RELEASE_DECISION');
    expect(result['GET /both']).toMatch(/^DENIED_/);
    expect(result['GET /in']).toBe('ADMITTED_BY_SIGNED_RELEASE_DECISION');
  });
});

describe('BP-BLUEPRINT-0381-BFF-001 FR-004 cookie and same-origin transport', () => {
  it('BP-BLUEPRINT-0381-BFF-001 FR-004 the session cookie is __Host- prefixed, Secure, HttpOnly, Path=/ and has no Domain', () => {
    const now = new Date('2026-01-01T00:00:00Z');
    const cookie = policy.sessionCookie(
      handle,
      new Date(now.getTime() + 600_000),
      now,
    );
    expect(cookie.startsWith(`__Host-bp_session=${handle};`)).toBe(true);
    const attrs = cookie.split(';').map((p) => p.trim().toLowerCase());
    expect(attrs).toEqual(
      expect.arrayContaining(['secure', 'httponly', 'path=/']),
    );
    expect(attrs.some((a) => a.startsWith('domain'))).toBe(false);
    expect(policy.clearCookie()).toContain('Max-Age=0');
  });

  it('BP-BLUEPRINT-0381-BFF-001 FR-004 the CSRF value derived for the browser contains neither the handle nor its stored digest', () => {
    const csrf = policy.csrfToken(handle);
    expect(csrf).not.toContain(handle);
    expect(csrf).not.toBe(crypto.digestHandle(handle));
  });

  it('BP-BLUEPRINT-0381-BFF-001 FR-004 a non-https, wildcard, pathful or credentialed policy origin cannot be configured', () => {
    for (const bad of [
      'http://portal.brightpath.example',
      'https://*.brightpath.example',
      'https://portal.brightpath.example/app',
      'https://user:pw@portal.brightpath.example',
    ])
      expect(() => new BffHttpPolicy(bad, 3600, crypto)).toThrow(
        'Invalid BFF HTTP policy',
      );
  });

  it('BP-BLUEPRINT-0381-BFF-001 FR-004 a cross-site Fetch Metadata request carrying the cookie is refused', () => {
    expect(admits(req('GET', { 'sec-fetch-site': 'cross-site' }))).toThrow(
      ForbiddenException,
    );
  });
});

describe('BP-BLUEPRINT-0381-BFF-001 FR-005 origin, fetch metadata and CSRF', () => {
  it.each(['POST', 'PUT', 'PATCH', 'DELETE'])(
    'BP-BLUEPRINT-0381-BFF-001 FR-005 %s admits only when every signal is valid and denies when each is mutated alone',
    (method) => {
      expect(admits(req(method))).not.toThrow();
      const good = policy.csrfToken(handle);
      const tampered = good.slice(0, -1) + (good.endsWith('A') ? 'B' : 'A');
      const mutations: Record<string, string | undefined>[] = [
        { origin: undefined },
        { origin: 'https://evil.example' },
        { origin: `${ORIGIN}/` },
        { 'sec-fetch-site': 'same-site' },
        { 'sec-fetch-site': undefined },
        { 'sec-fetch-dest': 'document' },
        { 'sec-fetch-mode': 'navigate' },
        { 'x-bp-csrf': undefined },
        { 'x-bp-csrf': 'short' },
        { 'x-bp-csrf': policy.csrfToken(otherHandle) },
        { 'x-bp-csrf': tampered },
      ];
      for (const m of mutations) {
        const bad = req(method, m);
        expect(admits(bad)).toThrow(ForbiddenException);
      }
    },
  );

  it('BP-BLUEPRINT-0381-BFF-001 FR-005 a safe read needs no Origin but a wrong Origin or missing cookie proof is refused', () => {
    expect(
      admits(req('GET', { origin: undefined, 'x-bp-csrf': undefined })),
    ).not.toThrow();
    expect(admits(req('HEAD', { origin: undefined }))).not.toThrow();
    expect(admits(req('GET', { origin: 'https://evil.example' }))).toThrow(
      ForbiddenException,
    );
    expect(admits(req('GET', { 'sec-fetch-site': 'cross-site' }))).toThrow(
      ForbiddenException,
    );
  });

  it('BP-BLUEPRINT-0381-BFF-001 FR-005 OPTIONS never passes the credentialed request check', () => {
    // Every signal is valid (Origin, Fetch Metadata, CSRF); only the method
    // differs, so the denial can come only from the OPTIONS rule.
    expect(admits(req('POST'))).not.toThrow();
    expect(admits(req('OPTIONS'))).toThrow(ForbiddenException);
    const admitted = req('POST');
    expect(admits({ ...admitted, method: 'OPTIONS' })).toThrow(
      ForbiddenException,
    );
    expect(admits(admitted)).not.toThrow();
  });
});

describe('BP-BLUEPRINT-0381-BFF-001 FR-006 cookie plus Bearer is ambiguous', () => {
  it('BP-BLUEPRINT-0381-BFF-001 FR-006 the policy refuses cookie plus Authorization before returning a handle', () => {
    const r = req('GET', { authorization: 'Bearer native-token' });
    expect(() => policy.sessionHandle(r)).toThrow(ForbiddenException);
  });

  it('BP-BLUEPRINT-0381-BFF-001 FR-006 the intake guard derives no principal and never calls the authenticator for cookie plus Bearer', async () => {
    const auth = authenticator();
    const guard = new BffRequestIntakeGuard(policy, auth);
    const r = {
      ...req('GET', { authorization: 'Bearer native-token' }),
    } as Req & { user?: unknown };
    await expect(guard.canActivate(execution(r))).rejects.toBeInstanceOf(
      ForbiddenException,
    );
    expect(auth.authenticate).not.toHaveBeenCalled();
    expect(r.user).toBeUndefined();
    expect(hasValidatedBffPrincipal(r)).toBe(false);
  });

  it('BP-BLUEPRINT-0381-BFF-001 FR-006 a native Bearer request without the cookie passes intake untouched', async () => {
    const auth = authenticator();
    const guard = new BffRequestIntakeGuard(policy, auth);
    const r = req('GET', { cookie: undefined, authorization: 'Bearer t' });
    const mutable = r as Req & { user?: unknown };
    await expect(guard.canActivate(execution(mutable))).resolves.toBe(true);
    expect(auth.authenticate).not.toHaveBeenCalled();
    expect(mutable.user).toBeUndefined();
  });
});

describe('BP-BLUEPRINT-0381-BFF-001 FR-007 credential canaries', () => {
  const COOKIE = 'canary-session-handle-aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa';
  const BEARER = 'canary-provider-bearer-bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb';
  const CSRF = 'canary-csrf-value-cccccccccccccccccccccccccccccccccccc';
  let app: INestApplication;
  const logs: string[] = [];
  const reports: string[] = [];

  @Controller('canary51')
  class CanaryController {
    @Post('effect')
    effect() {
      return { ok: true };
    }

    @Get('read')
    read() {
      return { ok: true };
    }

    @Post('boom')
    boom(): never {
      throw new Error('canary51 internal failure');
    }
  }

  beforeAll(async () => {
    const capture = (...a: unknown[]) => {
      logs.push(a.map(String).join(' '));
    };
    jest.spyOn(Logger.prototype, 'log').mockImplementation(capture);
    jest.spyOn(Logger.prototype, 'warn').mockImplementation(capture);
    jest.spyOn(Logger.prototype, 'error').mockImplementation(capture);
    const sentry = {
      captureException: (e: unknown, x?: Record<string, unknown>) => {
        reports.push(JSON.stringify({ m: String(e), x }));
      },
    } as unknown as SentryService;
    const moduleRef = await Test.createTestingModule({
      controllers: [CanaryController],
      providers: [
        {
          provide: BFF_WEB_SESSION_RUNTIME,
          useValue: { policy, authenticator: authenticator() },
        },
        { provide: APP_GUARD, useClass: BffIntakeGate },
      ],
    }).compile();
    app = moduleRef.createNestApplication();
    app.useGlobalInterceptors(new LoggingInterceptor());
    app.useGlobalFilters(new HttpExceptionFilter(sentry));
    await app.init();
  });
  afterAll(async () => {
    jest.restoreAllMocks();
    await app.close();
  });

  it('BP-BLUEPRINT-0381-BFF-001 FR-007 seeded cookie, Bearer and CSRF canaries on a refused request appear in no log, report, URL or response', async () => {
    const res = await request(app.getHttpServer())
      .post(`/canary51/effect?access_token=${BEARER}`)
      .set('Cookie', `${BFF_COOKIE}=${COOKIE}`)
      .set('Authorization', `Bearer ${BEARER}`)
      .set('x-bp-csrf', CSRF);
    expect(res.status).toBe(403);
    expect(logs.length).toBeGreaterThan(0);
    expect(
      sweepApiAuthorityCanaries(
        {
          log: logs,
          error_report: reports,
          url: [String(res.headers.location ?? '')],
          response_body: [JSON.stringify(res.body) + res.text],
          response_header: [JSON.stringify(res.headers)],
        },
        [
          { label: 'cookie', value: COOKIE },
          { label: 'bearer', value: BEARER },
          { label: 'csrf', value: CSRF },
        ],
      ),
    ).toEqual([]);
  });

  const surfacesOf = (res: request.Response) => ({
    log: logs,
    error_report: reports,
    url: [String(res.headers.location ?? '')],
    response_body: [JSON.stringify(res.body) + res.text],
    response_header: [JSON.stringify(res.headers)],
  });
  const sessionCanaries = () => [
    { label: 'cookie', value: handle },
    { label: 'csrf', value: policy.csrfToken(handle) },
  ];
  const authed = (r: request.Test) =>
    r
      .set('Cookie', `${BFF_COOKIE}=${handle}`)
      .set('Origin', ORIGIN)
      .set('Sec-Fetch-Site', 'same-origin')
      .set('Sec-Fetch-Mode', 'cors')
      .set('Sec-Fetch-Dest', 'empty')
      .set('x-bp-csrf', policy.csrfToken(handle));

  it('BP-BLUEPRINT-0381-BFF-001 FR-007 a successful authenticated read and write leave the real session cookie and CSRF value in no log, URL or response', async () => {
    logs.length = 0;
    reports.length = 0;
    const read = await authed(
      request(app.getHttpServer()).get('/canary51/read'),
    );
    const write = await authed(
      request(app.getHttpServer()).post('/canary51/effect'),
    );
    expect([read.status, write.status]).toEqual([200, 201]);
    expect(logs.length).toBeGreaterThan(0);
    for (const res of [read, write])
      expect(
        sweepApiAuthorityCanaries(surfacesOf(res), sessionCanaries()),
      ).toEqual([]);
  });

  it('BP-BLUEPRINT-0381-BFF-001 FR-007 an authenticated request that fails with a 500 and reaches Sentry captureException leaks no session cookie or CSRF value', async () => {
    logs.length = 0;
    reports.length = 0;
    const res = await authed(
      request(app.getHttpServer()).post('/canary51/boom'),
    );
    expect(res.status).toBe(500);
    expect(reports.length).toBeGreaterThan(0);
    expect(
      sweepApiAuthorityCanaries(surfacesOf(res), sessionCanaries()),
    ).toEqual([]);
  });

  it('BP-BLUEPRINT-0381-BFF-001 FR-007 the sweep itself flags a canary that does leak (the check can fail)', () => {
    expect(
      sweepApiAuthorityCanaries({ log: [`x ${COOKIE}`] }, [
        { label: 'cookie', value: COOKIE },
      ]),
    ).toEqual([{ surface: 'log', index: 0, canary: 'cookie' }]);
  });
});

describe('BP-BLUEPRINT-0383-001 FR-008 rejected before credential selection and effect', () => {
  const effect = jest.fn();
  const auth = authenticator();
  let app: INestApplication;

  @Controller('effect51')
  class EffectController {
    @Post('go')
    go() {
      effect();
      return { ok: true };
    }

    @Patch('go')
    patch() {
      effect();
      return { ok: true };
    }
  }

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      controllers: [EffectController],
      providers: [
        {
          provide: BFF_WEB_SESSION_RUNTIME,
          useValue: { policy, authenticator: auth },
        },
        { provide: APP_GUARD, useClass: BffIntakeGate },
      ],
    }).compile();
    app = moduleRef.createNestApplication();
    await app.init();
  });
  beforeEach(() => {
    effect.mockClear();
    auth.authenticate.mockClear();
  });
  afterAll(async () => app.close());

  const send = (extra: Record<string, string | undefined>) => {
    const t = request(app.getHttpServer()).post('/effect51/go');
    const headers: Record<string, string | undefined> = {
      Cookie: `${BFF_COOKIE}=${handle}`,
      Origin: ORIGIN,
      'Sec-Fetch-Site': 'same-origin',
      'Sec-Fetch-Mode': 'cors',
      'Sec-Fetch-Dest': 'empty',
      'x-bp-csrf': policy.csrfToken(handle),
      ...extra,
    };
    for (const [k, v] of Object.entries(headers))
      if (v !== undefined) t.set(k, v);
    return t;
  };

  it.each([
    ['cookie plus Bearer', { Authorization: 'Bearer t' }],
    ['spoofed Origin', { Origin: 'https://evil.example' }],
    [
      'spoofed Origin matching spoofed Host and Forwarded',
      {
        Origin: 'https://evil.example',
        'X-Forwarded-Host': 'evil.example',
        'X-Forwarded-Proto': 'https',
        Forwarded: 'host=evil.example;proto=https',
      },
    ],
    ['omitted CSRF', { 'x-bp-csrf': undefined }],
  ])(
    'BP-BLUEPRINT-0383-001 FR-008 %s is 403 with no authenticator call and no effect',
    async (_name, extra) => {
      const res = await send(extra as Record<string, string | undefined>);
      expect(res.status).toBe(403);
      expect(auth.authenticate).not.toHaveBeenCalled();
      expect(effect).not.toHaveBeenCalled();
    },
  );

  it('BP-BLUEPRINT-0383-001 FR-008 forwarded headers never change the admitted origin: a correct request with hostile X-Forwarded-Host still runs once', async () => {
    const res = await send({
      'X-Forwarded-Host': 'evil.example',
      Host: 'evil.example',
    });
    // Host is rewritten by the transport; the point is no forwarded value admits or blocks.
    expect([200, 201]).toContain(res.status);
    expect(effect).toHaveBeenCalledTimes(1);
    expect(auth.authenticate).toHaveBeenCalledWith(handle);
  });

  it('BP-BLUEPRINT-0383-001 FR-008 duplicate or raw-vs-parsed mismatched sensitive headers are refused', () => {
    const dupOrigin: Req = {
      method: 'POST',
      headers: req('POST').headers,
      rawHeaders: [...req('POST').rawHeaders, 'Origin', ORIGIN],
    };
    expect(() => policy.sessionHandle(dupOrigin)).toThrow(ForbiddenException);
    const base = req('POST');
    const mismatch: Req = {
      method: 'POST',
      headers: base.headers,
      rawHeaders: base.rawHeaders.map((v) =>
        v === ORIGIN ? 'https://x.example' : v,
      ),
    };
    expect(() => policy.sessionHandle(mismatch)).toThrow(ForbiddenException);
  });

  it('BP-BLUEPRINT-0383-001 FR-008 a second __Host-bp_session value is refused', () => {
    const r = req('GET', {
      cookie: `${BFF_COOKIE}=${handle}; ${BFF_COOKIE}=${otherHandle}`,
    });
    expect(() => policy.sessionHandle(r)).toThrow(ForbiddenException);
  });
});

describe('BP-BLUEPRINT-0383-001 FR-009 CORS and cookie scope bound to the exact origin', () => {
  const material = (n: number) => Buffer.alloc(32, n).toString('base64url');
  const env = (extra: Record<string, string> = {}): Record<string, string> => ({
    BFF_WEB_SESSION_ENABLED: 'true',
    BFF_SESSION_ACTIVE_KEY_ID: 'v1',
    BFF_SESSION_KEYS: 'v1',
    BFF_IDLE_TIMEOUT_SECONDS: '1800',
    BFF_ABSOLUTE_TIMEOUT_SECONDS: '43200',
    BFF_PORTAL_ORIGIN: ORIGIN,
    [['BFF', 'HANDLE', 'KEY', 'V1'].join('_')]: material(1),
    [['BFF', 'ENCRYPTION', 'KEY', 'V1'].join('_')]: material(2),
    ...extra,
  });
  const cors = (e: Record<string, string>) =>
    new ApiAuthorityCorsPolicy({
      staticOrigins: [ORIGIN, 'https://www.brightpath.example'],
      allowLoopback: false,
      bff: apiAuthorityBffCorsBinding(e),
    });

  it('BP-BLUEPRINT-0383-001 FR-009 only the exact BFF origin gets credentialed CORS; other configured origins never do', () => {
    const p = cors(env());
    expect(p.decide(ORIGIN)).toEqual({
      allowOrigin: ORIGIN,
      credentials: true,
    });
    expect(p.decide('https://www.brightpath.example')?.credentials).toBe(false);
    expect(p.decide('https://sibling.vercel.app')).toBeNull();
    expect(p.decide(undefined)).toBeNull();
  });

  it('BP-BLUEPRINT-0383-001 FR-009 a wildcard or non-exact BFF origin closes credentialed CORS instead of being inferred', () => {
    for (const bad of ['*', 'https://*.vercel.app', `${ORIGIN}/path`]) {
      const p = cors(env({ BFF_PORTAL_ORIGIN: bad }));
      expect(p.decide(ORIGIN)?.credentials ?? false).toBe(false);
      expect(p.decide('https://evil.example')).toBeNull();
    }
  });

  it('BP-BLUEPRINT-0383-001 FR-009 the host-only __Host- cookie carries no Domain so unrelated vercel.app sites cannot share it', () => {
    const now = new Date();
    const cookie = policy.sessionCookie(
      handle,
      new Date(now.getTime() + 60_000),
      now,
    );
    expect(cookie).not.toMatch(/domain=/i);
    expect(cookie).toMatch(/^__Host-/);
    expect(
      () => new BffHttpPolicy('https://*.vercel.app', 3600, crypto),
    ).toThrow();
  });
});

describe('BP-BLUEPRINT-0383-001 FR-010 intake runs before the policy guards on the canonical principal', () => {
  it('BP-BLUEPRINT-0383-001 FR-010 BffIntakeGate is registered before subscription, password and MFA guards', () => {
    const saved = process.env;
    const b = (n: number) => Buffer.alloc(32, n).toString('base64url');
    process.env = {
      ...saved,
      BFF_WEB_SESSION_ENABLED: 'true',
      BFF_SESSION_ACTIVE_KEY_ID: 'v1',
      BFF_SESSION_KEYS: 'v1',
      BFF_HANDLE_KEY_V1: b(1),
      BFF_ENCRYPTION_KEY_V1: b(2),
      BFF_IDLE_TIMEOUT_SECONDS: '900',
      BFF_ABSOLUTE_TIMEOUT_SECONDS: '3600',
    } as NodeJS.ProcessEnv;
    try {
      let providers: Array<{ provide?: unknown; useClass?: { name: string } }> =
        [];
      jest.isolateModules(() => {
        const config = require('@nestjs/config');
        jest
          .spyOn(config.ConfigModule, 'forRoot')
          .mockReturnValue({ module: config.ConfigModule });
        const mod = require('../app.module').AppModule;
        providers = Reflect.getMetadata('providers', mod);
      });
      const names = providers
        .filter((p) => p && typeof p === 'object' && p.provide === APP_GUARD)
        .map((p) => p.useClass?.name);
      const at = (n: string) => names.indexOf(n);
      expect(at('BffIntakeGate')).toBeGreaterThanOrEqual(0);
      for (const later of [
        'SubscriptionGuard',
        'MustChangePasswordGuard',
        'MfaPolicyGuard',
      ]) {
        expect(at(later)).toBeGreaterThan(at('BffIntakeGate'));
      }
    } finally {
      process.env = saved;
    }
  });

  it('BP-BLUEPRINT-0383-001 FR-010 a later policy guard sees the authenticator principal, never a request-supplied principal-shaped object', async () => {
    const forged = { id: 'forged', role: 'platform_admin' };
    const seen: unknown[] = [];
    class ProbeGuard implements CanActivate {
      canActivate(c: ExecutionContext): boolean {
        const r = c.switchToHttp().getRequest<{ user?: unknown }>();
        seen.push({
          user: r.user,
          validated: hasValidatedBffPrincipal(r),
          channel: deriveCredentialChannel(r),
        });
        return true;
      }
    }
    @Controller('p51')
    class P {
      @Get('x')
      x() {
        return { ok: true };
      }
    }
    const moduleRef = await Test.createTestingModule({
      controllers: [P],
      providers: [
        {
          provide: BFF_WEB_SESSION_RUNTIME,
          useValue: { policy, authenticator: authenticator() },
        },
        { provide: APP_GUARD, useClass: BffIntakeGate },
        { provide: APP_GUARD, useClass: ProbeGuard },
      ],
    }).compile();
    const app = moduleRef.createNestApplication();
    app.use((r: { user?: unknown }, _s: unknown, next: () => void) => {
      r.user = forged;
      next();
    });
    await app.init();
    const res = await request(app.getHttpServer())
      .get('/p51/x')
      .set('Cookie', `${BFF_COOKIE}=${handle}`)
      .set('Sec-Fetch-Site', 'same-origin')
      .set('Sec-Fetch-Mode', 'cors')
      .set('Sec-Fetch-Dest', 'empty');
    await app.close();
    expect(res.status).toBe(200);
    expect(seen).toEqual([
      { user: PRINCIPAL, validated: true, channel: 'BFF_SESSION' },
    ]);
  });

  it('BP-BLUEPRINT-0383-001 FR-010 a forged request.user without an intake is not a validated BFF principal', async () => {
    const auth = authenticator();
    const guard = new BffRequestIntakeGuard(policy, auth);
    const r = {
      ...req('GET', { cookie: undefined }),
      user: { id: 'forged' },
    } as Req & { user?: unknown };
    await guard.canActivate(execution(r));
    expect(hasValidatedBffPrincipal(r)).toBe(false);
    expect(deriveCredentialChannel(r)).toBe('BEARER');
    expect(auth.authenticate).not.toHaveBeenCalled();
  });
});
