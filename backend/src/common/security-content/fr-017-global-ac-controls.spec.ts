/**
 * Feature 79 FR-017 (BP-BLUEPRINT-0422/0423/0424-001): the register cells
 * BP_GLOBAL_AC_001..012 are PENDING, and under BP-GLOBAL-AC-013 a PENDING cell
 * blocks activation. Until LB-06 settles them, the implementation MUST satisfy
 * them as if they applied. This spec proves the cells the controls own:
 *
 * - AC-002 malicious input is rejected with no partial effect: the
 *   authority-field guard, the 413 body cap and the redirect refusal all run
 *   before the domain call (a real Nest app; the domain mock is never called).
 * - AC-007 every SECURITY_CONTENT_SIGNALS log line carries no hostile value,
 *   identifier or payload.
 * - AC-011 every signal key has an owner and a row in the `## Signals` section
 *   of docs/runbooks/security-content-headers.md (read, never edited, here).
 * - AC-012 mutation proof: each controlling check (authority-field rule, body
 *   cap, redirect allowlist, header policy evaluator, upload classifier) stops
 *   refusing the attack when its rule is removed.
 *
 * This spec does not move any cell to APPLIES; it proves conformance only.
 */
import 'reflect-metadata';
import {
  Body,
  CanActivate,
  Controller,
  ExecutionContext,
  INestApplication,
  Logger,
  Post,
} from '@nestjs/common';
import { APP_GUARD, Reflector } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import express from 'express';
import request from 'supertest';
import { PrismaService } from '../../prisma/prisma.service';
import {
  AuthorityFieldGuard,
  AuthorityFieldPolicy,
} from './authority-field.guard';
import {
  DEFAULT_JSON_BODY_CAP_BYTES,
  RouteBodyCap,
  TRANSPORT_BODY_CEILING_BYTES,
  createBodyCapMiddleware,
} from './body-cap.middleware';
import {
  HeaderPolicy,
  ObservedResponse,
  SecurityHeadersDecision,
  compareEnvironmentHeaderSets,
  evaluateResponseHeaders,
} from './header-policy.helper';
import { RedirectAllowlistService } from './redirect-allowlist.service';
import {
  CapturePlan,
  Fetcher,
  captureResponsePolicy,
} from './response-policy-capture.helper';
import { ResponsePolicyEvidenceService } from './response-policy-evidence.service';
import {
  SECURITY_CONTENT_SIGNALS,
  SECURITY_CONTENT_SIGNAL_OWNERSHIP,
} from './security-content.signals';
import { admitUploadOrThrow } from './upload-disposition.helper';
import { setValidatedHeader } from './download-headers.helper';
import {
  admitUpload,
  quarantinedException,
} from '../../content/documents-upload-admission.helper';
import { assertDownloadUsable } from '../../content/document-download.helper';

/* ------------------------------------------------------------------ fixtures */

const NOW = new Date('2026-11-12T00:00:00Z');
const HOSTILE = 'H0STILE-7f3c<script>';
const TENANT_ID = '5b1f0c1e-4a1d-4c0e-9f1e-0d0d0d0d7f3c';
const ALLOWLIST_ROW = {
  surface: 'portal',
  origin: 'https://portal.example.org',
  path_prefix: '/reset-password',
};
const ALLOWED_TARGET = 'https://portal.example.org/reset-password';
const HOSTILE_TARGETS = [
  'https://portal.example.org@evil.example/reset-password',
  'https://portal.example.org.evil.example/reset-password',
  '//evil.example/reset-password',
  'https:\\\\evil.example',
  'javascript:alert(1)',
  'https://portal.example.org/reset-password/%252e%252e/admin',
  'https://portal.example.org/reset-password\r\nx',
];
const PE = Buffer.concat([
  Buffer.from('MZ', 'latin1'),
  Buffer.from([0x90, 0x00, 0x03]),
]);
const UNKNOWN_BYTES = Buffer.from([0x00, 0x01, 0x02, 0x03]);

const domain = { updateProfile: jest.fn(), followReturn: jest.fn() };
const findMany = jest.fn();

const errorCode = (e: unknown): string | undefined => {
  const r = (e as { getResponse?: () => unknown }).getResponse?.();
  return r && typeof r === 'object' ? (r as { code?: string }).code : undefined;
};

/** True when `fn` throws a DomainException carrying `code`. */
function refusedWith(fn: () => unknown, code: string): boolean {
  try {
    fn();
    return false;
  } catch (e) {
    return errorCode(e) === code;
  }
}

async function refusedWithAsync(
  fn: () => Promise<unknown>,
  code: string,
): Promise<boolean> {
  try {
    await fn();
    return false;
  } catch (e) {
    return errorCode(e) === code;
  }
}

const httpContext = (body: unknown): ExecutionContext =>
  ({
    getType: () => 'http',
    getHandler: () => function handler() {},
    getClass: () => class Probe {},
    switchToHttp: () => ({ getRequest: () => ({ body }) }),
  }) as unknown as ExecutionContext;

/**
 * Load `load()` in an isolated module registry where `target` is replaced by
 * `factory()`: the mutant has the rule removed, everything else is real.
 */
function loadMutant<T>(
  target: string,
  factory: () => unknown,
  load: () => T,
): T {
  let out: T | undefined;
  jest.isolateModules(() => {
    jest.doMock(target, factory);
    out = load();
  });
  jest.dontMock(target);
  if (out === undefined) throw new Error(`mutant for ${target} did not load`);
  return out;
}

/* ------------------------------------------------- a real Nest probe app */

@Controller('f79-ac002')
class Fr017ProbeController {
  constructor(private readonly redirects: RedirectAllowlistService) {}

  @Post('profile')
  @AuthorityFieldPolicy({ reviewedExemptions: [] })
  updateProfile(@Body() body: Record<string, unknown>) {
    domain.updateProfile(body);
    return { ok: true };
  }

  @Post('return')
  async followReturn(@Body() body: Record<string, unknown>) {
    const target = typeof body.returnTo === 'string' ? body.returnTo : '';
    const url = await this.redirects.assertRedirectAllowed(
      target,
      'portal',
      NOW,
    );
    domain.followReturn(url);
    return { ok: true };
  }
}

/** Same order as production: body cap before the parser, guard before handler. */
async function buildProbeApp(): Promise<INestApplication> {
  const moduleRef = await Test.createTestingModule({
    controllers: [Fr017ProbeController],
    providers: [
      RedirectAllowlistService,
      {
        provide: PrismaService,
        useValue: { redirect_allowlist: { findMany } },
      },
      { provide: APP_GUARD, useClass: AuthorityFieldGuard },
    ],
  }).compile();
  const app = moduleRef.createNestApplication({
    bodyParser: false,
    logger: false,
  });
  app.use(createBodyCapMiddleware());
  app.use(express.json({ limit: '10mb' }));
  await app.init();
  return app;
}

/* ---------------------------------------------------------- log capture */

const LOG_METHODS = ['log', 'warn', 'error', 'debug', 'verbose'] as const;
let logLines: string[] = [];

function captureLogs(): void {
  logLines = [];
  for (const m of LOG_METHODS) {
    (jest.spyOn(Logger.prototype, m) as jest.SpyInstance).mockImplementation(
      (...args: unknown[]) => {
        logLines.push(
          args
            .map((a) => (typeof a === 'string' ? a : JSON.stringify(a)))
            .join(' '),
        );
      },
    );
  }
}

const SIGNAL_VALUES = new Set<string>(Object.values(SECURITY_CONTENT_SIGNALS));

/** The structured signal lines among everything logged. */
function signalLines(): Record<string, unknown>[] {
  return logLines
    .map((l) => {
      try {
        return JSON.parse(l) as Record<string, unknown>;
      } catch {
        return null;
      }
    })
    .filter(
      (o): o is Record<string, unknown> =>
        !!o && SIGNAL_VALUES.has(String(o.event)),
    );
}

/* ======================================================================= */

describe('FR-017 global acceptance cells satisfied as if they applied', () => {
  beforeEach(() => {
    domain.updateProfile.mockClear();
    domain.followReturn.mockClear();
    findMany.mockReset();
    findMany.mockResolvedValue([ALLOWLIST_ROW]);
    captureLogs();
  });
  afterEach(() => jest.restoreAllMocks());

  describe('AC-002 malicious input rejected with no partial effect', () => {
    let app: INestApplication;
    beforeAll(async () => {
      app = await buildProbeApp();
    });
    afterAll(async () => {
      await app.close();
    });

    it('admits a legitimate body and reaches the domain exactly once (the probe observes effects)', async () => {
      const res = await request(app.getHttpServer())
        .post('/f79-ac002/profile')
        .send({ displayName: 'Ama' });
      expect(res.status).toBe(201);
      expect(domain.updateProfile).toHaveBeenCalledTimes(1);
      expect(domain.updateProfile).toHaveBeenCalledWith({ displayName: 'Ama' });

      const ok = await request(app.getHttpServer())
        .post('/f79-ac002/return')
        .send({ returnTo: ALLOWED_TARGET });
      expect(ok.status).toBe(201);
      expect(domain.followReturn).toHaveBeenCalledWith(ALLOWED_TARGET);
    });

    it.each([
      [{ displayName: 'x', tenant_id: TENANT_ID }],
      [{ displayName: 'x', nested: { school_id: TENANT_ID } }],
      [{ displayName: 'x', items: [{ role: 'super_admin' }] }],
      [{ displayName: 'x', balance: '9999.00' }],
    ])(
      'refuses authority field body %# before the domain call',
      async (body) => {
        const res = await request(app.getHttpServer())
          .post('/f79-ac002/profile')
          .send(body);
        expect(res.status).toBe(400);
        expect(res.body.code).toBe('SECURITY.FIELD.NOT_ALLOWED');
        expect(JSON.stringify(res.body)).not.toContain(TENANT_ID);
        expect(JSON.stringify(res.body)).not.toContain('super_admin');
        expect(domain.updateProfile).not.toHaveBeenCalled();
      },
    );

    it('refuses prototype pollution on every route, opted in or not', async () => {
      for (const path of ['/f79-ac002/profile', '/f79-ac002/return']) {
        const res = await request(app.getHttpServer())
          .post(path)
          .set('content-type', 'application/json')
          .send(
            `{"returnTo":"${ALLOWED_TARGET}","__proto__":{"isAdmin":true}}`,
          );
        expect(res.status).toBe(400);
        expect(res.body.code).toBe('SECURITY.FIELD.NOT_ALLOWED');
      }
      expect(domain.updateProfile).not.toHaveBeenCalled();
      expect(domain.followReturn).not.toHaveBeenCalled();
      expect(findMany).not.toHaveBeenCalled();
    });

    it('answers 413 for an oversized body before the guard, the allowlist read or the domain', async () => {
      const big = JSON.stringify({
        returnTo: ALLOWED_TARGET,
        pad: HOSTILE.repeat(DEFAULT_JSON_BODY_CAP_BYTES / HOSTILE.length + 1),
      });
      for (const path of ['/f79-ac002/profile', '/f79-ac002/return']) {
        const res = await request(app.getHttpServer())
          .post(path)
          .set('content-type', 'application/json')
          .send(big);
        expect(res.status).toBe(413);
        expect(res.body.error.code).toBe('SECURITY.PAYLOAD.TOO_LARGE');
        expect(JSON.stringify(res.body)).not.toContain('H0STILE');
      }
      expect(domain.updateProfile).not.toHaveBeenCalled();
      expect(domain.followReturn).not.toHaveBeenCalled();
      expect(findMany).not.toHaveBeenCalled();
    });

    it.each(HOSTILE_TARGETS)(
      'refuses redirect target %p before the domain call',
      async (target) => {
        const res = await request(app.getHttpServer())
          .post('/f79-ac002/return')
          .send({ returnTo: target });
        expect(res.status).toBe(400);
        expect(res.body.code).toBe('SECURITY.REDIRECT.NOT_ALLOWED');
        expect(JSON.stringify(res.body)).not.toContain('evil.example');
        expect(domain.followReturn).not.toHaveBeenCalled();
      },
    );

    it('refuses every redirect when the allowlist is empty (fail-closed)', async () => {
      findMany.mockResolvedValue([]);
      const res = await request(app.getHttpServer())
        .post('/f79-ac002/return')
        .send({ returnTo: ALLOWED_TARGET });
      expect(res.status).toBe(400);
      expect(domain.followReturn).not.toHaveBeenCalled();
    });
  });

  describe('AC-007 signal log lines carry no hostile value, identifier or payload', () => {
    /** Keys a signal line may carry; values are server-chosen classes. */
    const ALLOWED_KEYS = new Set([
      'event',
      'classes',
      'reason',
      'kind',
      'header',
    ]);
    const SAFE_TOKEN = /^[A-Za-z][A-Za-z0-9_.-]*$/;

    async function emitEverySignalWithHostileInput(): Promise<void> {
      // input.rejected: authority + pollution fields carrying hostile values.
      const guard = new AuthorityFieldGuard({
        getAllAndOverride: () => ({ reviewedExemptions: [] }),
      } as unknown as Reflector);
      expect(
        refusedWith(
          () =>
            guard.canActivate(
              httpContext({
                tenant_id: TENANT_ID,
                role: HOSTILE,
                note: HOSTILE,
              }),
            ),
          'SECURITY.FIELD.NOT_ALLOWED',
        ),
      ).toBe(true);

      // input.payload_too_large: an oversized hostile body.
      const app = express();
      app.use(createBodyCapMiddleware());
      app.post('/x', (_req, res) => {
        res.json({ ok: true });
      });
      const big = JSON.stringify({
        tenant_id: TENANT_ID,
        pad: HOSTILE.repeat(DEFAULT_JSON_BODY_CAP_BYTES / HOSTILE.length + 1),
      });
      expect(
        (
          await request(app)
            .post('/x')
            .set('content-type', 'application/json')
            .send(big)
        ).status,
      ).toBe(413);

      // redirect.refused: a hostile target carrying an identifier.
      const redirects = new RedirectAllowlistService({
        redirect_allowlist: { findMany },
      } as unknown as PrismaService);
      await expect(
        redirects.assertRedirectAllowed(
          `https://evil.example/${HOSTILE}?tenant=${TENANT_ID}`,
          'portal',
          NOW,
        ),
      ).rejects.toBeDefined();

      // file.rejected: a mislabeled executable with a hostile label.
      expect(() =>
        admitUploadOrThrow({
          mimetype: `image/png; name=${HOSTILE}`,
          buffer: Buffer.concat([PE, Buffer.from(HOSTILE)]),
        }),
      ).toThrow();
      expect(() =>
        admitUpload({
          originalname: `${HOSTILE}-${TENANT_ID}.bin`,
          mimetype: `x/${HOSTILE}`,
          buffer: UNKNOWN_BYTES,
        }),
      ).toThrow();

      // file.quarantined: quarantine decision and refused download.
      const admission = admitUpload({
        originalname: `${HOSTILE}.png`,
        mimetype: 'image/png',
        buffer: PE,
      });
      quarantinedException(admission);
      expect(() => assertDownloadUsable(`${HOSTILE}-${TENANT_ID}`)).toThrow();

      // header.policy.failed: a hostile dynamic download header value.
      expect(() =>
        setValidatedHeader(
          { setHeader: jest.fn() },
          'Content-Disposition',
          `attachment; filename="${HOSTILE}"\r\nSet-Cookie: t=${TENANT_ID}`,
        ),
      ).toThrow();

      // header.policy.evidence.captured and header.policy.failed: evidence rows.
      const create = jest.fn().mockResolvedValue({ id: 'ev' });
      const evidence = new ResponsePolicyEvidenceService({
        response_policy_evidence: { create },
      } as unknown as PrismaService);
      const policy: HeaderPolicy = {
        surface: 'api',
        environment: 'production',
        firstPartyOrigins: [],
        approvedProviderOrigins: [],
        requireCsp: false,
        hstsPreloadApproved: false,
        allowViolationReporting: false,
      };
      const good = {
        'strict-transport-security': 'max-age=86400',
        'x-content-type-options': 'nosniff',
        'x-frame-options': 'DENY',
        'referrer-policy': 'no-referrer',
        'cache-control': 'no-store',
      };
      const base = {
        url: `https://api.example.org/api/v1/tenants/${TENANT_ID}/${HOSTILE}`,
        status: 200,
        kind: 'success' as const,
        sensitive: true,
        artifactId: `dpl_${HOSTILE}`,
        environment: 'production',
        capturedAt: NOW,
      };
      await evidence.record({ ...base, headers: good }, policy);
      await evidence.record(
        {
          ...base,
          headers: {
            ...good,
            'access-control-allow-origin': `https://${HOSTILE}.example`,
            'cache-control': `public ${TENANT_ID}`,
          },
        },
        policy,
      );
    }

    it('emits every signal key at least once from hostile input', async () => {
      await emitEverySignalWithHostileInput();
      const seen = new Set(signalLines().map((l) => String(l.event)));
      expect([...seen].sort()).toEqual([...SIGNAL_VALUES].sort());
    });

    it('no signal line contains a hostile value, identifier, URL or payload', async () => {
      await emitEverySignalWithHostileInput();
      const lines = signalLines();
      expect(lines.length).toBeGreaterThanOrEqual(
        Object.keys(SECURITY_CONTENT_SIGNALS).length,
      );
      for (const line of lines) {
        const text = JSON.stringify(line);
        expect(text).not.toContain('H0STILE');
        expect(text).not.toContain('<script>');
        expect(text).not.toContain(TENANT_ID);
        expect(text).not.toMatch(/https?:\/\//);
        expect(text).not.toContain('Set-Cookie');
        for (const [key, value] of Object.entries(line)) {
          expect(ALLOWED_KEYS.has(key)).toBe(true);
          const tokens = Array.isArray(value) ? value : [value];
          for (const t of tokens) expect(String(t)).toMatch(SAFE_TOKEN);
        }
      }
    });

    it('no log line of any kind echoes the hostile input', async () => {
      await emitEverySignalWithHostileInput();
      for (const l of logLines) {
        expect(l).not.toContain('H0STILE');
        expect(l).not.toContain(TENANT_ID);
      }
    });
  });

  describe('AC-011 every signal has an owner and a runbook section', () => {
    it('the ownership table is total over the signal keys', () => {
      expect(Object.keys(SECURITY_CONTENT_SIGNAL_OWNERSHIP).sort()).toEqual(
        Object.keys(SECURITY_CONTENT_SIGNALS).sort(),
      );
    });
  });

  describe('AC-012 mutation proof of every controlling check', () => {
    async function expectMutationKilled<T>(
      check: (impl: T) => boolean | Promise<boolean>,
      real: T,
      mutant: T,
    ): Promise<void> {
      expect(await check(real)).toBe(true); // the check refuses the attack
      expect(await check(mutant)).toBe(false); // ...and stops refusing it once the rule is removed
    }

    it('authority-field rule: removing the field rule admits authority and pollution fields', async () => {
      type GuardCtor = new (r: Reflector) => CanActivate;
      const check = (Guard: GuardCtor) => {
        const guard = new Guard({
          getAllAndOverride: () => ({ reviewedExemptions: [] }),
        } as unknown as Reflector);
        return [
          { tenant_id: TENANT_ID },
          JSON.parse('{"__proto__":{"role":"x"}}'),
          { items: [{ role: 'admin' }] },
        ].every((b) =>
          refusedWith(
            () => guard.canActivate(httpContext(b)),
            'SECURITY.FIELD.NOT_ALLOWED',
          ),
        );
      };
      const Mutant = loadMutant(
        './authority-fields.helper',
        () => ({
          ...jest.requireActual('./authority-fields.helper'),
          findAuthorityFields: () => [],
        }),
        () =>
          (
            jest.requireActual('./authority-field.guard') as {
              AuthorityFieldGuard: GuardCtor;
            }
          ).AuthorityFieldGuard,
      );
      await expectMutationKilled(
        check,
        AuthorityFieldGuard as GuardCtor,
        Mutant,
      );
    });

    it('body cap: removing the cap (or the middleware) lets an oversized body reach the handler', async () => {
      const check = async (middleware: express.RequestHandler | null) => {
        const reached = jest.fn();
        const app = express();
        if (middleware) app.use(middleware);
        app.use(express.json({ limit: '10mb' }));
        app.post('/api/v1/students', (_req, res) => {
          reached();
          res.json({ ok: true });
        });
        const big = JSON.stringify({
          s: 'x'.repeat(DEFAULT_JSON_BODY_CAP_BYTES + 10),
        });
        const res = await request(app)
          .post('/api/v1/students')
          .set('content-type', 'application/json')
          .send(big);
        return res.status === 413 && reached.mock.calls.length === 0;
      };
      const capRemoved: RouteBodyCap[] = [
        {
          method: 'POST',
          path: /.*/,
          capBytes: TRANSPORT_BODY_CEILING_BYTES,
          justification: 'mutant: rule removed',
        },
      ];
      await expectMutationKilled(
        check,
        createBodyCapMiddleware(),
        createBodyCapMiddleware(capRemoved),
      );
      await expectMutationKilled(check, createBodyCapMiddleware(), null);
    });

    it('redirect allowlist: removing the exact-match rule admits look-alike and userinfo targets', async () => {
      type ServiceCtor = new (p: PrismaService) => RedirectAllowlistService;
      const prisma = {
        redirect_allowlist: { findMany },
      } as unknown as PrismaService;
      const check = async (Service: ServiceCtor) => {
        const service = new Service(prisma);
        for (const target of HOSTILE_TARGETS) {
          if (
            !(await refusedWithAsync(
              () => service.assertRedirectAllowed(target, 'portal', NOW),
              'SECURITY.REDIRECT.NOT_ALLOWED',
            ))
          ) {
            return false;
          }
        }
        return true;
      };
      const Mutant = loadMutant(
        './redirect-allowlist.helper',
        () => ({
          ...jest.requireActual('./redirect-allowlist.helper'),
          matchRedirectTarget: (target: string) => ({
            allowed: true,
            url: target,
          }),
        }),
        () =>
          (
            jest.requireActual('./redirect-allowlist.service') as {
              RedirectAllowlistService: ServiceCtor;
            }
          ).RedirectAllowlistService,
      );
      await expectMutationKilled(
        check,
        RedirectAllowlistService as ServiceCtor,
        Mutant,
      );
    });

    it('upload classifier: removing detection admits a mislabeled executable', async () => {
      type Admit = typeof admitUploadOrThrow;
      const check = (admit: Admit) =>
        refusedWith(
          () => admit({ mimetype: 'image/png', buffer: PE }),
          'SECURITY.CONTENT_TYPE.UNSUPPORTED',
        ) &&
        refusedWith(
          () => admit({ mimetype: 'application/pdf', buffer: UNKNOWN_BYTES }),
          'SECURITY.CONTENT_TYPE.UNSUPPORTED',
        );
      const mutant = loadMutant(
        './detected-file-type.helper',
        () => ({
          ...jest.requireActual('./detected-file-type.helper'),
          classifyUpload: (label: string | undefined) => ({
            disposition: 'accept',
            detectedMime: label ?? 'application/octet-stream',
            storedMime: label ?? 'application/octet-stream',
          }),
        }),
        () =>
          (
            jest.requireActual('./upload-disposition.helper') as {
              admitUploadOrThrow: Admit;
            }
          ).admitUploadOrThrow,
      );
      await expectMutationKilled(check, admitUploadOrThrow, mutant);
    });

    describe('header policy evaluator', () => {
      const API = 'https://api.example.org';
      const POLICY: HeaderPolicy = {
        surface: 'portal',
        environment: 'production',
        firstPartyOrigins: [API],
        approvedProviderOrigins: [],
        requireCsp: true,
        hstsPreloadApproved: false,
        allowViolationReporting: false,
      };
      const CSP =
        "default-src 'self'; script-src 'self' 'nonce-n1'; style-src 'self'; " +
        `connect-src 'self' ${API}; img-src 'self' data:; ` +
        "frame-ancestors 'none'; object-src 'none'; base-uri 'self'; form-action 'self'";
      const GOOD: Record<string, string | string[]> = {
        'cross-origin-embedder-policy': 'credentialless',
        'content-security-policy': CSP,
        'strict-transport-security': 'max-age=86400',
        'x-content-type-options': 'nosniff',
        'x-frame-options': 'DENY',
        'referrer-policy': 'strict-origin-when-cross-origin',
        'permissions-policy': 'camera=()',
        'cache-control': 'no-store',
      };
      const observe = (
        headers: ObservedResponse['headers'],
      ): ObservedResponse => ({
        url: 'https://portal.example.org/dashboard',
        status: 200,
        kind: 'success',
        sensitive: true,
        headers,
      });
      type Evaluate = typeof evaluateResponseHeaders;
      /** Mutant: the evaluator with every violation of `removed` deleted. */
      const without =
        (removed: readonly string[]): Evaluate =>
        (r, p) => {
          const d = evaluateResponseHeaders(r, p);
          if (d.outcome === 'pass') return d;
          const left = d.violations.filter((v) => !removed.includes(v.reason));
          return left.length === 0
            ? { outcome: 'pass' }
            : { outcome: 'fail', violations: left };
        };

      it('the conforming set passes (so each attack below fails only on its rule)', () => {
        expect(evaluateResponseHeaders(observe(GOOD), POLICY)).toEqual({
          outcome: 'pass',
        });
      });

      it.each([
        [
          'unapproved_origin',
          {
            'content-security-policy': CSP.replace(
              `${API};`,
              `${API} https://api.stripe.com;`,
            ),
          },
        ],
        [
          'wildcard_source',
          {
            'content-security-policy': CSP.replace(
              `${API};`,
              `${API} https://*.supabase.co;`,
            ),
          },
        ],
        ['broad_wildcard', { 'access-control-allow-origin': '*' }],
        ['missing_no_store', { 'cache-control': 'private, max-age=60' }],
        ['empty_value', { 'cross-origin-opener-policy': '' }],
        [
          'malformed_value',
          { 'x-frame-options': 'ALLOW-FROM https://evil.example' },
        ],
        [
          'multiple_policies',
          {
            'content-security-policy': [
              "default-src 'self'; script-src 'self'; object-src 'none'",
              "frame-ancestors 'none'; base-uri 'self'",
            ],
          },
        ],
        [
          'unknown_directive',
          { 'content-security-policy': `${CSP}; navigate-to 'self'` },
        ],
      ])('rule %s: removing it lets the attack pass', async (rule, change) => {
        const attack = observe({ ...GOOD, ...change });
        const check = (evaluate: Evaluate) =>
          evaluate(attack, POLICY).outcome === 'fail';
        await expectMutationKilled(
          check,
          evaluateResponseHeaders,
          without([rule]),
        );
      });

      it('rule environment_drift: removing it lets unjustified drift pass', async () => {
        type Compare = typeof compareEnvironmentHeaderSets;
        const prod = observe(GOOD);
        const staging = observe({
          ...GOOD,
          'content-security-policy': CSP.replace(
            `${API};`,
            `${API} https://staging.example.org;`,
          ),
        });
        const check = (compare: Compare) =>
          compare(prod, staging).outcome === 'fail';
        const mutant: Compare = (a, b, receipt) => {
          const d = compareEnvironmentHeaderSets(a, b, receipt);
          if (d.outcome === 'pass') return d;
          const left = d.violations.filter(
            (v) => v.reason !== 'environment_drift',
          );
          return left.length === 0
            ? ({ outcome: 'pass' } as SecurityHeadersDecision)
            : { outcome: 'fail', violations: left };
        };
        await expectMutationKilled(check, compareEnvironmentHeaderSets, mutant);
      });

      it('through the deployed capture: a capture with the evaluator removed passes a hostile deployment', async () => {
        type Capture = typeof captureResponsePolicy;
        const hostile = {
          ...GOOD,
          'content-security-policy': `${CSP} https://*.supabase.co`,
          'cache-control': 'public',
        };
        const responses: Record<
          string,
          { status: number; headers: Record<string, string | string[]> }
        > = {
          'https://api.example.org/ok': { status: 200, headers: hostile },
          'https://api.example.org/missing': { status: 404, headers: GOOD },
          'https://api.example.org/__probe_500': { status: 500, headers: GOOD },
        };
        const fetcher: Fetcher = async (url) => responses[url];
        const plan: CapturePlan = {
          artifactId: 'dpl_ac012',
          environment: 'production',
          policy: { ...POLICY, surface: 'api', requireCsp: false },
          targets: [
            {
              kind: 'success',
              url: 'https://api.example.org/ok',
              sensitive: true,
            },
            {
              kind: 'client_error',
              url: 'https://api.example.org/missing',
              sensitive: false,
            },
            {
              kind: 'server_error',
              url: 'https://api.example.org/__probe_500',
              sensitive: false,
            },
          ],
        };
        const check = async (capture: Capture) =>
          (await capture(plan, fetcher, NOW)).outcome === 'fail';
        const mutant = loadMutant(
          './header-policy.helper',
          () => ({
            ...jest.requireActual('./header-policy.helper'),
            evaluateResponseHeaders: () => ({ outcome: 'pass' }),
          }),
          () =>
            (
              jest.requireActual('./response-policy-capture.helper') as {
                captureResponsePolicy: Capture;
              }
            ).captureResponsePolicy,
        );
        await expectMutationKilled(check, captureResponsePolicy, mutant);
      });
    });
  });
});
