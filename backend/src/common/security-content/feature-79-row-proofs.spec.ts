/**
 * Feature 79 (BPB-SECURITY-CONTENT-HEADERS) per-row proofs. Every test drives
 * the real unit (configureApp pipeline, guard, filter, encoders, sanitiser,
 * evaluator, capture, upload admission, throttler guard); only DB / fetch
 * boundaries are doubles. The unit under test is never mocked.
 */
import { mkdtempSync } from '../../../test/temp-root';
import 'reflect-metadata';
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import {
  Body,
  Controller,
  ExecutionContext,
  Get,
  INestApplication,
  Logger,
  Post,
  Query,
  ServiceUnavailableException,
} from '@nestjs/common';
import { APP_GUARD, Reflector } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import {
  IsArray,
  ArrayMaxSize,
  IsOptional,
  IsString,
  MaxLength,
} from 'class-validator';
import request from 'supertest';
import { configureApp } from '../../app-setup';
import { PostgresThrottlerStorage } from '../../cache/postgres-throttler.storage';
import {
  admitUpload,
  NON_RENDERING_MIME,
} from '../../content/documents-upload-admission.helper';
import { DocumentsUploadController } from '../../content/documents-upload.controller';
import { PrismaService } from '../../prisma/prisma.service';
import { PaginationQueryDto } from '../dto/pagination.dto';
import { HttpExceptionFilter } from '../filters/http-exception.filter';
import { AppThrottlerGuard } from '../guards/app-throttler.guard';
import { MULTER_UPLOAD_LIMITS } from '../multer-limits';
import { firstSchoolHeaderPolicy } from '../graph-security-content-headers-policy-helper';
import {
  AuthorityFieldGuard,
  AuthorityFieldPolicy,
} from './authority-field.guard';
import { findAuthorityFields } from './authority-fields.helper';
import {
  DEFAULT_JSON_BODY_CAP_BYTES,
  resolveBodyCap,
} from './body-cap.middleware';
import {
  attachmentDisposition,
  encodeCsvCell,
  encodeHtmlText,
  selectContextEncoder,
  validateCssValue,
  validateDeepLink,
  validateHeaderValue,
  validateNavigationUrl,
} from './context-encoders.helper';
import { classifyUpload } from './detected-file-type.helper';
import { setValidatedHeader } from './download-headers.helper';
import {
  HeaderPolicy,
  ObservedResponse,
  compareEnvironmentHeaderSets,
  evaluateResponseHeaders,
} from './header-policy.helper';
import { RedirectAllowlistService } from './redirect-allowlist.service';
import { captureResponsePolicy } from './response-policy-capture.helper';
import {
  RICH_TEXT_POLICY,
  sanitizeRichText,
} from './rich-text-sanitizer.helper';
import {
  PRISMA_RAW_CALL,
  RAW_SQL_ALLOWLIST,
  UNSAFE_RAW_API,
} from './raw-sql-allowlist';
import {
  compareWithBaseline,
  dtoBoundFindings,
  inventoryControllers,
  listSourceFiles,
  routeBindingFindings,
} from './route-inventory.helper';
import { SECURITY_CONTENT_SIGNALS } from './security-content.signals';
import { admitUploadOrThrow } from './upload-disposition.helper';

// Explicit synthetic deployment settings: none is compiled in (INV-TRUTH-247).
process.env.TRUST_PROXY_HOPS = '1';
process.env.API_PUBLIC_URL = 'https://api.example.test';

const SRC = path.resolve(__dirname, '..', '..');
const NOW = new Date('2026-11-12T00:00:00Z');
const PE = Buffer.concat([
  Buffer.from('MZ', 'latin1'),
  Buffer.from([0x90, 0x00, 0x03]),
]);
const ELF = Buffer.from([0x7f, 0x45, 0x4c, 0x46, 0x02]);
const PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00]);
const SVG = Buffer.from('<svg onload=alert(1)>');
const ALLOW = [
  {
    surface: 'portal' as const,
    origin: 'https://portal.example.org',
    pathPrefix: '/help',
  },
];

/* ------------------------------------------------------------ probe app */

const domain = {
  create: jest.fn(),
  list: jest.fn(),
  follow: jest.fn(),
  boom: jest.fn(),
};
const findMany = jest.fn();

class ItemDto {
  @IsString() @MaxLength(20) name!: string;
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(3)
  @IsString({ each: true })
  @MaxLength(10, { each: true })
  tags?: string[];
}

@Controller('f79probe')
class ProbeController {
  constructor(private readonly redirects: RedirectAllowlistService) {}
  @Post('items')
  @AuthorityFieldPolicy({ reviewedExemptions: [] })
  create(@Body() dto: ItemDto) {
    domain.create(dto);
    return { name: dto.name };
  }
  @Get('items')
  list(@Query() q: PaginationQueryDto) {
    domain.list(q);
    return { limit: q.limit };
  }
  @Post('return')
  async follow(@Body() body: { returnTo?: string }) {
    const url = await this.redirects.assertRedirectAllowed(
      String(body.returnTo ?? ''),
      'portal',
      NOW,
    );
    domain.follow(url);
    return { url };
  }
  @Get('boom')
  boom(): never {
    domain.boom();
    throw new Error(
      'ENOENT /var/task/backend/dist/secret.js at Object.<anonymous>',
    );
  }
}

async function probeApp(): Promise<INestApplication> {
  const ref = await Test.createTestingModule({
    controllers: [ProbeController],
    providers: [
      RedirectAllowlistService,
      {
        provide: PrismaService,
        useValue: { redirect_allowlist: { findMany } },
      },
      { provide: APP_GUARD, useClass: AuthorityFieldGuard },
    ],
  }).compile();
  const app = ref.createNestApplication({ bodyParser: false, logger: false });
  configureApp(app, { skipCors: true });
  app.useGlobalFilters(new HttpExceptionFilter());
  await app.init();
  return app;
}

const LOG_METHODS = ['log', 'warn', 'error', 'debug', 'verbose'] as const;
let logLines: string[] = [];
function captureLogs(): void {
  logLines = [];
  for (const m of LOG_METHODS) {
    (jest.spyOn(Logger.prototype, m) as jest.SpyInstance).mockImplementation(
      (...a: unknown[]) => {
        logLines.push(
          a
            .map((x) => (typeof x === 'string' ? x : JSON.stringify(x)))
            .join(' '),
        );
      },
    );
  }
}

const API_POLICY: HeaderPolicy = {
  surface: 'api',
  environment: 'production',
  firstPartyOrigins: [],
  approvedProviderOrigins: [],
  requireCsp: false,
  hstsPreloadApproved: false,
  allowViolationReporting: false,
};
const PORTAL_POLICY = firstSchoolHeaderPolicy('portal', 'production', [
  'https://api.example.org',
]);
const GOOD_CSP =
  "default-src 'self'; script-src 'self' 'nonce-abc123'; style-src 'self' 'nonce-abc123'; connect-src 'self' https://api.example.org; " +
  "frame-ancestors 'none'; object-src 'none'; base-uri 'self'";
const GOOD_HEADERS: Record<string, string> = {
  'cross-origin-embedder-policy': 'credentialless',
  'content-security-policy': GOOD_CSP,
  'strict-transport-security': 'max-age=86400',
  'x-content-type-options': 'nosniff',
  'x-frame-options': 'DENY',
  'referrer-policy': 'strict-origin-when-cross-origin',
  'permissions-policy': 'camera=()',
  'cache-control': 'no-store',
};
const seen = (
  headers: ObservedResponse['headers'],
  policy = PORTAL_POLICY,
  over: Partial<ObservedResponse> = {},
) => {
  const d = evaluateResponseHeaders(
    {
      url: 'https://portal.example.org/',
      status: 200,
      kind: 'success',
      sensitive: true,
      headers,
      ...over,
    },
    policy,
  );
  return d.outcome === 'pass'
    ? []
    : d.violations.map(
        (v) => `${v.header}${v.directive ? `:${v.directive}` : ''}:${v.reason}`,
      );
};

const nonTestSources = () =>
  listSourceFiles(SRC, /\.ts$/).filter(
    (f) =>
      !/\.(spec|test)\.ts$/.test(f) &&
      !f.includes(`${path.sep}testing${path.sep}`),
  );

function failingPrisma(): PrismaService {
  const fail = jest
    .fn()
    .mockRejectedValue(new Error('connection refused: secret-host:5432'));
  return { $queryRaw: fail, $executeRaw: fail } as unknown as PrismaService;
}
function uploadContext(): ExecutionContext {
  const req = {
    method: 'POST',
    path: '/api/v1/documents/upload-file',
    url: '/x',
    ip: '203.0.113.7',
    headers: {},
  };
  return {
    getType: () => 'http',
    getHandler: () => DocumentsUploadController.prototype.uploadFile,
    getClass: () => DocumentsUploadController,
    switchToHttp: () => ({
      getRequest: () => req,
      getResponse: () => ({ header: jest.fn(), setHeader: jest.fn() }),
    }),
  } as unknown as ExecutionContext;
}

describe('feature 79 row proofs', () => {
  const ENV = process.env.NODE_ENV;
  let app: INestApplication;
  beforeAll(async () => {
    process.env.NODE_ENV = 'production';
    app = await probeApp();
  });
  afterAll(async () => {
    await app.close();
    process.env.NODE_ENV = ENV;
  });
  beforeEach(() => {
    jest.restoreAllMocks();
    Object.values(domain).forEach((m) => m.mockReset());
    findMany.mockReset();
  });

  /* ---------------------------------------------------------- user stories */

  it('BP-BLUEPRINT-0422-AC-001 US-79.1: SQL-like text stays inert data, authority fields are refused without effect and a mislabeled executable is quarantined', async () => {
    const ok = await request(app.getHttpServer())
      .post('/api/v1/f79probe/items')
      .send({ name: "x' OR '1'='1" });
    expect(ok.status).toBe(201);
    expect(domain.create).toHaveBeenCalledWith(
      expect.objectContaining({ name: "x' OR '1'='1" }),
    );
    domain.create.mockClear();
    for (const body of [
      { name: 'a', tenant_id: 't2' },
      { name: 'a', role: 'super_admin' },
      JSON.parse(
        '{"name":"a","__proto__":{"x":1},"constructor":{"prototype":1}}',
      ),
    ]) {
      const res = await request(app.getHttpServer())
        .post('/api/v1/f79probe/items')
        .send(body);
      expect(res.status).toBe(400);
    }
    expect(domain.create).not.toHaveBeenCalled();
    const q = admitUpload({
      originalname: 'photo.png',
      mimetype: 'image/png',
      buffer: PE,
    });
    expect(q).toMatchObject({
      lifecycleState: 'quarantined',
      quarantineReason: 'executable_content',
      storedMime: NON_RENDERING_MIME,
    });
    expect(() =>
      admitUploadOrThrow({ mimetype: 'image/png', buffer: PE }),
    ).toThrow('This file type is not allowed');
  });

  it('BP-BLUEPRINT-0423-AC-001 US-79.2: hostile rich text, javascript URLs, CSV formulas, redirects and header values each fail safely in their own context', async () => {
    const out = sanitizeRichText(
      {
        type: 'doc',
        content: [
          { type: 'script', text: 'alert(1)' },
          {
            type: 'paragraph',
            content: [
              {
                type: 'text',
                text: 'hi',
                marks: [
                  { type: 'link', attrs: { href: 'javascript:alert(1)' } },
                ],
              },
            ],
          },
        ],
      },
      { linkSurface: 'portal', linkDestinations: ALLOW },
    );
    expect(out.ok && out.doc).toEqual({
      type: 'doc',
      content: [{ type: 'paragraph', content: [{ type: 'text', text: 'hi' }] }],
    });
    expect(validateNavigationUrl('javascript:alert(1)')).toEqual({
      ok: false,
      reason: 'disallowed_scheme',
    });
    expect(encodeCsvCell('=HYPERLINK("http://e")')).toEqual({
      ok: true,
      value: '"\'=HYPERLINK(""http://e"")"',
    });
    expect(validateHeaderValue('a\r\nSet-Cookie: x=1')).toEqual({
      ok: false,
      reason: 'control_character',
    });
    findMany.mockResolvedValue([
      {
        surface: 'portal',
        origin: 'https://portal.example.org',
        path_prefix: '/help',
      },
    ]);
    const bad = await request(app.getHttpServer())
      .post('/api/v1/f79probe/return')
      .send({ returnTo: 'https://portal.example.org@evil.example/help' });
    expect(bad.status).toBeGreaterThanOrEqual(400);
    expect(domain.follow).not.toHaveBeenCalled();
    const good = await request(app.getHttpServer())
      .post('/api/v1/f79probe/return')
      .send({ returnTo: 'https://portal.example.org/help/a' });
    expect(good.status).toBe(201);
    expect(domain.follow).toHaveBeenCalledWith(
      'https://portal.example.org/help/a',
    );
  });

  it('BP-BLUEPRINT-0424-AC-001 US-79.3: deployed responses with a broad origin or a missing cache control fail release evidence', async () => {
    const targets = [
      { kind: 'success' as const, url: 'https://p/', sensitive: true },
      { kind: 'client_error' as const, url: 'https://p/404', sensitive: false },
      { kind: 'server_error' as const, url: 'https://p/500', sensitive: false },
      {
        kind: 'static_asset' as const,
        url: 'https://p/a.js',
        sensitive: false,
      },
      {
        kind: 'service_worker' as const,
        url: 'https://p/sw.js',
        sensitive: false,
      },
    ];
    const status = (u: string) =>
      u.endsWith('404') ? 404 : u.endsWith('500') ? 500 : 200;
    const plan = {
      artifactId: 'dpl_x',
      environment: 'production',
      policy: PORTAL_POLICY,
      targets,
    };
    const run = (h: Record<string, string>) =>
      captureResponsePolicy(
        plan,
        async (u) => ({ status: status(u), headers: h }),
        NOW,
      );
    expect((await run(GOOD_HEADERS)).outcome).toBe('pass');
    expect(
      (
        await run({
          ...GOOD_HEADERS,
          'content-security-policy': `${GOOD_CSP}; img-src https://*.supabase.co`,
        })
      ).outcome,
    ).toBe('fail');
    const noCache = { ...GOOD_HEADERS };
    delete noCache['cache-control'];
    expect((await run(noCache)).outcome).toBe('fail');
  });

  /* ---------------------------------------------------------------- 0422 */

  it('BP-BLUEPRINT-0422-001 FR-001: the global pipe whitelists, forbids unknown fields and enforces string and array bounds before the handler', async () => {
    const post = (b: unknown) =>
      request(app.getHttpServer())
        .post('/api/v1/f79probe/items')
        .send(b as object);
    expect((await post({ name: 'ok', tags: ['a'] })).status).toBe(201);
    domain.create.mockClear();
    expect((await post({ name: 'ok', extra: 1 })).status).toBe(400);
    expect((await post({ name: 'x'.repeat(21) })).status).toBe(400);
    expect(
      (await post({ name: 'ok', tags: ['a', 'b', 'c', 'd'] })).status,
    ).toBe(400);
    expect((await post({ name: 'ok', tags: ['x'.repeat(11)] })).status).toBe(
      400,
    );
    expect((await post({ name: 'ok', tags: { 0: 'a' } })).status).toBe(400);
    expect(domain.create).not.toHaveBeenCalled();
  });

  it('BP-BLUEPRINT-0422-001 FR-002: authority fields are never accepted from a body at any depth and the response does not echo the value', async () => {
    for (const f of [
      'tenant_id',
      'school_id',
      'schoolId',
      'organization_id',
      'principal_id',
      'user_id',
      'role',
      'status',
      'price',
      'balance',
      'owner_id',
    ]) {
      expect(
        findAuthorityFields({ [f]: 'v' }).length +
          findAuthorityFields({ n: [{ [f]: 'v' }] }).length,
      ).toBeGreaterThan(0);
    }
    const res = await request(app.getHttpServer())
      .post('/api/v1/f79probe/items')
      .send({ name: 'a', tenant_id: 'LEAK-7f3c' });
    expect(res.status).toBe(400);
    expect(JSON.stringify(res.body)).not.toContain('LEAK-7f3c');
    expect(domain.create).not.toHaveBeenCalled();
  });

  it('BP-BLUEPRINT-0422-001 FR-003: no unsafe raw API outside tests and every Prisma.raw call site is on the closed allowlist', () => {
    const files = nonTestSources().filter(
      (f) => path.basename(f) !== 'raw-sql-allowlist.ts',
    );
    const rel = (f: string) => path.relative(SRC, f).split(path.sep).join('/');
    expect(
      files
        .filter((f) => UNSAFE_RAW_API.test(fs.readFileSync(f, 'utf8')))
        .map(rel),
    ).toEqual([]);
    const allowed = new Set(RAW_SQL_ALLOWLIST.map((e) => e.file));
    expect(
      files
        .filter((f) => PRISMA_RAW_CALL.test(fs.readFileSync(f, 'utf8')))
        .map(rel)
        .filter((f) => !allowed.has(f)),
    ).toEqual([]);
    expect(UNSAFE_RAW_API.test('prisma.$executeRawUnsafe(q)')).toBe(true);
    expect(UNSAFE_RAW_API.test('prisma.$queryRaw`select 1`')).toBe(false);
  });

  it('BP-BLUEPRINT-0422-001 FR-004: uploads are admitted by detected type, mislabeled content is quarantined non-rendering and the name and disposition are safe', () => {
    expect(classifyUpload('image/png', PE)).not.toEqual(
      classifyUpload('image/png', PNG),
    );
    for (const [label, bytes, reason] of [
      ['image/png', PE, 'executable_content'],
      ['image/jpeg', ELF, 'executable_content'],
      ['image/png', SVG, 'script_capable_markup'],
      ['image/jpeg', PNG, 'type_mismatch'],
    ] as const) {
      const a = admitUpload({
        originalname: 'x.png',
        mimetype: label,
        buffer: bytes,
      });
      expect(a).toMatchObject({
        lifecycleState: 'quarantined',
        quarantineReason: reason,
        storedMime: NON_RENDERING_MIME,
      });
    }
    const ok = admitUpload({
      originalname: '../../etc/pa"ss\r\nwd.png',
      mimetype: 'image/png',
      buffer: PNG,
    });
    expect(ok.lifecycleState).toBeNull();
    expect(ok.disposition).toMatch(/^attachment; filename="/);
    expect(ok.disposition).not.toMatch(/[\r\n]|\.\.\//);
  });

  it('BP-BLUEPRINT-0422-001 FR-005: conformance is established per endpoint by the inventory ratchet, not assumed', () => {
    const controllers = listSourceFiles(SRC, /\.controller\.ts$/);
    const dtos = listSourceFiles(SRC, /\.dtos?\.ts$/);
    const entries = inventoryControllers(controllers, SRC);
    const baseline = JSON.parse(
      fs.readFileSync(
        path.join(__dirname, 'route-inventory.baseline.json'),
        'utf8',
      ),
    ) as { routeBindings: string[]; dtoBounds: string[] };
    expect(entries.length).toBeGreaterThan(1500);
    expect(
      compareWithBaseline(
        routeBindingFindings(entries),
        baseline.routeBindings,
      ),
    ).toEqual({ added: [], stale: [] });
    expect(
      compareWithBaseline(dtoBoundFindings(dtos, SRC), baseline.dtoBounds),
    ).toEqual({ added: [], stale: [] });
    // The ratchet is not vacuous: a new raw body binding is reported as added.
    const dir = mkdtempSync(path.join(os.tmpdir(), 'f79-fr005-'));
    const file = path.join(dir, 'z.controller.ts');
    fs.writeFileSync(
      file,
      "@Controller('z')\nexport class ZController {\n  @Post() create(@Body() body: any) {}\n}\n",
    );
    const fresh = routeBindingFindings(inventoryControllers([file], dir));
    expect(fresh.map((f) => f.rule)).toEqual(['raw_body_type']);
    expect(compareWithBaseline(fresh, baseline.routeBindings).added).toEqual(
      fresh.map((f) => f.fingerprint),
    );
  });

  it('BP-BLUEPRINT-0422-001 FR-014: a list page size above 100 is refused, 100 is admitted, and every body, upload and query has a cap', async () => {
    expect(
      (
        await request(app.getHttpServer()).get(
          '/api/v1/f79probe/items?limit=101',
        )
      ).status,
    ).toBe(400);
    expect(domain.list).not.toHaveBeenCalled();
    const ok = await request(app.getHttpServer()).get(
      '/api/v1/f79probe/items?limit=100',
    );
    expect(ok.status).toBe(200);
    expect(ok.body.limit ?? ok.body.data?.limit).toBe(100);
    expect(MULTER_UPLOAD_LIMITS.limits.files).toBe(1);
    expect(MULTER_UPLOAD_LIMITS.limits.fileSize).toBeLessThanOrEqual(
      50 * 1024 * 1024,
    );
    expect(resolveBodyCap('POST', '/api/v1/anything')).toBeLessThanOrEqual(
      10 * 1024 * 1024,
    );
  });

  it('BP-BLUEPRINT-0422-001 FR-015: the 10mb parser is a ceiling, the per-route 1 MB cap answers 413 before domain logic', async () => {
    expect(DEFAULT_JSON_BODY_CAP_BYTES).toBe(1024 * 1024);
    const big = JSON.stringify({
      name: 'a',
      pad: 'x'.repeat(DEFAULT_JSON_BODY_CAP_BYTES),
    });
    const res = await request(app.getHttpServer())
      .post('/api/v1/f79probe/items')
      .set('content-type', 'application/json')
      .send(big);
    expect(res.status).toBe(413);
    expect(JSON.stringify(res.body)).not.toContain('xxxx');
    expect(domain.create).not.toHaveBeenCalled();
    const small = await request(app.getHttpServer())
      .post('/api/v1/f79probe/items')
      .send({ name: 'a' });
    expect(small.status).toBe(201);
  });

  it('BP-BLUEPRINT-0422-001 FR-016: throttler storage failure fails closed with 503 for upload operations and never reports zero hits', async () => {
    const storage = new PostgresThrottlerStorage(failingPrisma());
    const err = await storage
      .increment('k', 1000, 5, 0, 'short')
      .catch((e: unknown) => e);
    expect(err).toBeInstanceOf(ServiceUnavailableException);
    expect(
      JSON.stringify((err as ServiceUnavailableException).getResponse()),
    ).not.toContain('secret-host');
    const guard = new AppThrottlerGuard(
      {
        throttlers: [
          { name: 'short', ttl: 1000, limit: 5 },
          { name: 'medium', ttl: 10000, limit: 30 },
          { name: 'long', ttl: 60000, limit: 120 },
        ],
      },
      storage,
      new Reflector(),
    );
    await guard.onModuleInit();
    await expect(guard.canActivate(uploadContext())).rejects.toBeInstanceOf(
      ServiceUnavailableException,
    );
    // A shared store that answers is the source of the count (not a local reset).
    const shared = {
      $queryRaw: jest
        .fn()
        .mockResolvedValue([{ count: 7, blocked_until: null }]),
      $executeRaw: jest.fn().mockResolvedValue(0),
    } as unknown as PrismaService;
    const rec = await new PostgresThrottlerStorage(shared).increment(
      'k',
      1000,
      5,
      0,
      'short',
    );
    expect(rec.totalHits).toBe(7);
  });

  /* ---------------------------------------------------------------- 0423 */

  it('BP-BLUEPRINT-0423-001 FR-006: rich text passes the versioned allowlist sanitiser and plain text is encoded for its context', () => {
    const r = sanitizeRichText(
      {
        type: 'doc',
        content: [
          {
            type: 'paragraph',
            content: [
              {
                type: 'text',
                text: 'a‮b',
                marks: [{ type: 'bold' }, { type: 'style' }],
              },
              { type: 'svg' },
            ],
          },
          { type: 'html', text: '<img onerror=x>' },
        ],
      },
      { linkSurface: 'portal', linkDestinations: ALLOW },
    );
    expect(r.ok && r.policyVersion).toBe(RICH_TEXT_POLICY.version);
    expect(r.ok && r.doc).toEqual({
      type: 'doc',
      content: [
        {
          type: 'paragraph',
          content: [{ type: 'text', text: 'ab', marks: [{ type: 'bold' }] }],
        },
      ],
    });
    expect(
      sanitizeRichText('<p>x</p>', {
        linkSurface: 'portal',
        linkDestinations: ALLOW,
      }),
    ).toMatchObject({ ok: false, reason: 'not_a_document' });
    expect(encodeHtmlText('<script>alert(1)</script>')).toEqual({
      ok: true,
      value: '&lt;script&gt;alert(1)&lt;/script&gt;',
    });
  });

  it('BP-BLUEPRINT-0423-001 FR-007: each output context has its own handler and unsupported forms fail safely', () => {
    for (const raw of [
      'javascript:alert(1)',
      'data:text/html,x',
      'vbscript:x',
      'foo-scheme:x',
      'java\tscript:x',
      '//evil.example',
    ]) {
      expect(selectContextEncoder('url').encode(raw).ok).toBe(false);
    }
    expect(validateCssValue('red; background:url(javascript:x)').ok).toBe(
      false,
    );
    expect(validateDeepLink('evil://x', ['brightpath:'])).toEqual(
      expect.objectContaining({ ok: false }),
    );
    expect(selectContextEncoder('csv').encode('+1+1')).toEqual({
      ok: true,
      value: '"\'+1+1"',
    });
    expect(
      selectContextEncoder('html_text').encode('<b>').ok &&
        selectContextEncoder('html_attribute').encode('"').ok,
    ).toBe(true);
    expect(selectContextEncoder('html_text').encode('a&b')).not.toEqual(
      selectContextEncoder('csv').encode('a&b'),
    );
    expect(() => selectContextEncoder('everything' as never)).toThrow(
      'No reviewed encoder',
    );
    expect(attachmentDisposition('a\r\nb"; c.pdf')).not.toMatch(/[\r\n]/);
    const res = { setHeader: jest.fn() };
    jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
    expect(() =>
      setValidatedHeader(res, 'X-Name', 'ok\r\nInjected: 1'),
    ).toThrow();
    expect(res.setHeader).not.toHaveBeenCalled();
  });

  it('BP-BLUEPRINT-0423-001 FR-008: redirect targets are checked against an exact origin and path allowlist and open redirects are refused', async () => {
    const svc = new RedirectAllowlistService({
      redirect_allowlist: { findMany },
    } as unknown as PrismaService);
    findMany.mockResolvedValue([
      {
        surface: 'portal',
        origin: 'https://portal.example.org',
        path_prefix: '/reset-password',
      },
    ]);
    await expect(
      svc.assertRedirectAllowed(
        'https://portal.example.org/reset-password/x',
        'portal',
        NOW,
      ),
    ).resolves.toBe('https://portal.example.org/reset-password/x');
    for (const t of [
      'https://portal.example.org.evil.example/reset-password',
      'https://portal.example.org@evil.example/reset-password',
      '//evil.example/reset-password',
      'https://portal.example.org/reset-password/%2e%2e/admin',
      'https://portal.example.org/reset-passwordX',
      'http://portal.example.org/reset-password',
      'javascript:alert(1)',
    ]) {
      await expect(
        svc.assertRedirectAllowed(t, 'portal', NOW),
      ).rejects.toMatchObject({ code: 'SECURITY.REDIRECT.NOT_ALLOWED' });
    }
    findMany.mockResolvedValue([]);
    await expect(
      svc.assertRedirectAllowed(
        'https://portal.example.org/reset-password',
        'portal',
        NOW,
      ),
    ).rejects.toMatchObject({ code: 'SECURITY.REDIRECT.NOT_ALLOWED' });
  });

  /* ---------------------------------------------------------------- 0424 */

  it('BP-BLUEPRINT-0424-001 FR-009: the real backend response carries the reviewed header policy and the portal policy rejects unsafe CSP forms', async () => {
    const res = await request(app.getHttpServer()).get(
      '/api/v1/f79probe/items?limit=1',
    );
    const h = res.headers as Record<string, string>;
    expect(h['x-content-type-options']).toBe('nosniff');
    expect(h['x-frame-options']).toBe('DENY');
    expect(h['referrer-policy']).toBe('strict-origin-when-cross-origin');
    expect(h['strict-transport-security']).not.toMatch(/preload/);
    expect(h['cache-control']).toMatch(/\bno-store\b/);
    expect(h['x-powered-by']).toBeUndefined();
    expect(seen(h, API_POLICY)).toEqual([]);
    expect(seen(GOOD_HEADERS)).toEqual([]);
    expect(
      seen({
        ...GOOD_HEADERS,
        'strict-transport-security':
          'max-age=63072000; includeSubDomains; preload',
      }),
    ).not.toEqual([]);
    expect(
      seen({
        ...GOOD_HEADERS,
        'content-security-policy': GOOD_CSP.replace(
          "'nonce-abc123'",
          "'unsafe-inline'",
        ),
      }),
    ).toContain('content-security-policy:script-src:unsafe_inline');
  });

  it('BP-BLUEPRINT-0424-001 FR-010: exactly one effective CSP, no unused broad provider origin, and the first-school profile approves none', () => {
    expect(PORTAL_POLICY.approvedProviderOrigins).toEqual([]);
    expect(
      seen({
        ...GOOD_HEADERS,
        'content-security-policy': [GOOD_CSP, GOOD_CSP],
      }),
    ).toContain('content-security-policy:multiple_policies');
    expect(
      seen({
        ...GOOD_HEADERS,
        'content-security-policy': `${GOOD_CSP}, default-src *`,
      }),
    ).toContain('content-security-policy:multiple_policies');
    const broad = GOOD_CSP.replace(
      "connect-src 'self'",
      "connect-src 'self' https://api.stripe.com https://*.supabase.co https://www.google-analytics.com",
    );
    expect(seen({ ...GOOD_HEADERS, 'content-security-policy': broad })).toEqual(
      expect.arrayContaining([
        'content-security-policy:connect-src:unapproved_origin',
        'content-security-policy:connect-src:wildcard_source',
      ]),
    );
    expect(
      seen(
        { ...GOOD_HEADERS, 'content-security-policy': broad },
        {
          ...PORTAL_POLICY,
          approvedProviderOrigins: [
            'https://api.stripe.com',
            'https://www.google-analytics.com',
          ],
        },
      ),
    ).toContain('content-security-policy:connect-src:wildcard_source');
  });

  it('BP-BLUEPRINT-0424-001 FR-011: evidence comes from captured deployed responses for every kind, a missing kind or wrong status fails, and the digest binds the headers', async () => {
    const targets = [
      { kind: 'success' as const, url: 'https://p/', sensitive: true },
      { kind: 'client_error' as const, url: 'https://p/404', sensitive: false },
      { kind: 'server_error' as const, url: 'https://p/500', sensitive: false },
      {
        kind: 'static_asset' as const,
        url: 'https://p/a.js',
        sensitive: false,
      },
      {
        kind: 'service_worker' as const,
        url: 'https://p/sw.js',
        sensitive: false,
      },
    ];
    const status = (u: string) =>
      u.endsWith('404') ? 404 : u.endsWith('500') ? 500 : 200;
    const fetcher = jest.fn(async (u: string) => ({
      status: status(u),
      headers: GOOD_HEADERS,
    }));
    const base = {
      artifactId: 'dpl_1',
      environment: 'production',
      policy: PORTAL_POLICY,
    };
    const full = await captureResponsePolicy(
      { ...base, targets },
      fetcher,
      NOW,
    );
    expect(full.outcome).toBe('pass');
    expect(fetcher).toHaveBeenCalledTimes(5);
    expect(full.records.map((r) => r.kind)).toEqual([
      'success',
      'client_error',
      'server_error',
      'static_asset',
      'service_worker',
    ]);
    const partial = await captureResponsePolicy(
      {
        ...base,
        targets: targets.filter(
          (t) => t.kind !== 'service_worker' && t.kind !== 'server_error',
        ),
      },
      fetcher,
      NOW,
    );
    expect(partial).toMatchObject({
      outcome: 'fail',
      missingKinds: ['server_error', 'service_worker'],
    });
    const wrongStatus = await captureResponsePolicy(
      { ...base, targets },
      async () => ({ status: 200, headers: GOOD_HEADERS }),
      NOW,
    );
    expect(wrongStatus.outcome).toBe('fail');
    await expect(
      captureResponsePolicy(
        { ...base, artifactId: ' ', targets },
        fetcher,
        NOW,
      ),
    ).rejects.toThrow('deployed artifact');
    const changed = await captureResponsePolicy(
      { ...base, targets },
      async (u) => ({
        status: status(u),
        headers: { ...GOOD_HEADERS, 'referrer-policy': 'no-referrer' },
      }),
      NOW,
    );
    expect(changed.records[0].headersDigest).not.toBe(
      full.records[0].headersDigest,
    );
  });

  it('BP-BLUEPRINT-0424-001 FR-012: a broad origin, missing sensitive cache control, empty or malformed value and unjustified environment drift each fail', () => {
    const base = seen(GOOD_HEADERS);
    expect(base).toEqual([]);
    const noCache = { ...GOOD_HEADERS };
    delete noCache['cache-control'];
    expect(seen(noCache).join()).toMatch(/cache-control/);
    expect(
      seen({ ...GOOD_HEADERS, 'cache-control': 'public, max-age=300' }).join(),
    ).toMatch(/cache-control/);
    expect(
      seen({ ...GOOD_HEADERS, 'x-content-type-options': '' }).join(),
    ).toMatch(/x-content-type-options/);
    expect(
      seen({ ...GOOD_HEADERS, 'x-content-type-options': 'sniff' }).join(),
    ).toMatch(/x-content-type-options/);
    expect(seen({ ...GOOD_HEADERS, 'referrer-policy': '  ' }).join()).toMatch(
      /referrer-policy/,
    );
    expect(
      seen({
        ...GOOD_HEADERS,
        'content-security-policy': GOOD_CSP.replace(
          'https://api.example.org',
          'https://*.supabase.co',
        ),
      }).length,
    ).toBeGreaterThan(0);
    const prod: ObservedResponse = {
      url: 'u',
      status: 200,
      kind: 'success',
      sensitive: true,
      headers: GOOD_HEADERS,
    };
    const stg: ObservedResponse = {
      ...prod,
      headers: { ...GOOD_HEADERS, 'referrer-policy': 'no-referrer' },
    };
    expect(compareEnvironmentHeaderSets(prod, stg)).toMatchObject({
      outcome: 'fail',
    });
    expect(compareEnvironmentHeaderSets(prod, stg, 'DEC-2')).toEqual({
      outcome: 'pass',
    });
  });

  it('BP-BLUEPRINT-0424-001 FR-013: error responses use the typed envelope without stack, paths or provider payloads and carry the same headers and no-store', async () => {
    captureLogs();
    for (const [url, code] of [
      ['/api/v1/f79probe/boom', 500],
      ['/api/v1/f79probe/missing', 404],
    ] as const) {
      const res = await request(app.getHttpServer()).get(url);
      expect(res.status).toBe(code);
      expect(res.body).toMatchObject({ success: false, data: null });
      expect(res.body.error).toEqual(
        expect.objectContaining({ code: expect.any(String) }),
      );
      expect(JSON.stringify(res.body)).not.toMatch(
        /\/var\/task|secret\.js|at Object|stack/,
      );
      const h = res.headers as Record<string, string>;
      expect(h['cache-control']).toMatch(/\bno-store\b/);
      expect(h['x-content-type-options']).toBe('nosniff');
      expect(h['x-frame-options']).toBe('DENY');
      expect(
        seen(h, API_POLICY, { kind: 'client_error', status: code }),
      ).toEqual([]);
    }
  });

  /* -------------------------------------------------------------- FR-017 */

  it('BP-BLUEPRINT-0422-001 BP-BLUEPRINT-0423-001 BP-BLUEPRINT-0424-001 BP-GLOBAL-AC-013 FR-017 NOT_PROVEN (as-if clause only; PENDING cells blocking activation not yet shown): malicious input is rejected with no partial effect and no hostile value reaches the logs', async () => {
    captureLogs();
    const HOSTILE = 'H0STILE-7f3c<script>';
    findMany.mockResolvedValue([
      {
        surface: 'portal',
        origin: 'https://portal.example.org',
        path_prefix: '/help',
      },
    ]);
    const attacks = [
      request(app.getHttpServer())
        .post('/api/v1/f79probe/items')
        .send({ name: HOSTILE, role: HOSTILE }),
      request(app.getHttpServer())
        .post('/api/v1/f79probe/items')
        .set('content-type', 'application/json')
        .send(
          JSON.stringify({
            name: 'a',
            pad: HOSTILE.repeat(DEFAULT_JSON_BODY_CAP_BYTES / 10),
          }),
        ),
      request(app.getHttpServer())
        .post('/api/v1/f79probe/return')
        .send({ returnTo: `https://evil.example/${HOSTILE}` }),
    ];
    const results = await Promise.all(attacks);
    expect(results.map((r) => r.status).every((s) => s >= 400)).toBe(true);
    expect(domain.create).not.toHaveBeenCalled();
    expect(domain.follow).not.toHaveBeenCalled();
    const lines = logLines.join('\n');
    expect(lines).not.toContain(HOSTILE);
    expect(lines).not.toContain('H0STILE');
    const signalValues = new Set<string>(
      Object.values(SECURITY_CONTENT_SIGNALS),
    );
    const signalled = logLines.filter((l) =>
      [...signalValues].some((s) => l.includes(s)),
    );
    expect(signalled.length).toBeGreaterThan(0);
    // Mutation proof of the controlling checks: weakened inputs are no longer refused.
    expect(findAuthorityFields({ name: 'a' })).toEqual([]);
    expect(
      resolveBodyCap('POST', '/api/v1/x', [
        {
          method: 'POST',
          path: /x$/,
          capBytes: 5 * 1024 * 1024,
          justification: 'reviewed',
        },
      ]),
    ).toBeGreaterThan(DEFAULT_JSON_BODY_CAP_BYTES);
    expect(seen({ ...GOOD_HEADERS, 'cache-control': 'no-store' })).toEqual([]);
  });
});
