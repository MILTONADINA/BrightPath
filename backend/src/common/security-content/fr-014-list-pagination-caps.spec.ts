// INV-VERIFY-024-CLASS: Enumerates every backend production source and asserts each multipart interceptor has limits and none raises maxHeaderSize.
/**
 * Feature 79 FR-014 (with FR-015) - every list is paginated at 100 or fewer
 * per page, and every body, upload and query size has an explicit cap.
 *
 * Proven here:
 *   1. every list query DTO's page-size field (limit / pageSize / perPage /
 *      take ...) carries a literal `@Max(n)` with n <= 100 - repo-wide by AST,
 *      ratcheted against route-inventory.baseline.json, and at runtime through
 *      class-validator for the shared pagination DTOs and the list DTOs this
 *      feature tightened (101 is refused, 100 accepted);
 *   2. every body-carrying handler has a body cap from resolveBodyCap (1 MB
 *      default, never above the 10 MB transport ceiling) and the cap
 *      middleware is mounted before the transport parsers;
 *   3. every multipart interceptor passes explicit multer limits
 *      (MULTER_UPLOAD_LIMITS: fileSize <= 50 MB, files: 1);
 *   4. the query string stays inside Node's default header cap (no
 *      maxHeaderSize override).
 * The fixture block is the mutation proof: each conforming fixture is broken,
 * the check must name it, and the restored fixture must pass again.
 */
import 'reflect-metadata';
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import * as ts from 'typescript';
import { plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';
import { Controller, INestApplication, Post, Req } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request = require('supertest');
import { configureApp } from '../../app-setup';
import {
  compareWithBaseline,
  dtoBoundFindings,
  inventoryControllers,
  listSourceFiles,
} from './route-inventory.helper';
import {
  DEFAULT_JSON_BODY_CAP_BYTES,
  TRANSPORT_BODY_CEILING_BYTES,
  resolveBodyCap,
} from './body-cap.middleware';
import { MAX_UPLOAD_BYTES, MULTER_UPLOAD_LIMITS } from '../multer-limits';
import {
  OffsetPaginationQueryDto,
  PaginationQueryDto,
} from '../dto/pagination.dto';
import { PageWindowQueryDto } from '../dto/page-window.dto';
import { CursorListQueryDto } from '../dto/cursor-list-query.dto';
import { CappedListQueryDto } from '../../grades/dto/capped-list-query.dto';
import { GradeRevisionHistoryQueryDto } from '../../grades/dto/grade-revision.dto';
import { SportsEventsQueryDto } from '../../activities/dto/activities.dto';
import { EventFeedQueryDto } from '../../events/dto/event-feed.dto';
import { SmsMessagesQueryDto } from '../../communication/sms/dto/sms-messages-query.dto';

// Explicit synthetic deployment settings: none is compiled in (INV-TRUTH-247).
process.env.TRUST_PROXY_HOPS = '1';
process.env.API_PUBLIC_URL = 'https://api.example.test';

const LIST_PAGE_MAX = 100;

// ----------------------------------------------------------------- checks --

const UPLOAD_INTERCEPTORS: Record<string, number> = {
  FileInterceptor: 1,
  FileFieldsInterceptor: 1,
  AnyFilesInterceptor: 0,
  FilesInterceptor: 2,
};

/** Multipart interceptors whose multer options carry no explicit limits. */
function uploadLimitFindings(
  sources: readonly { file: string; text: string }[],
): string[] {
  const findings: string[] = [];
  for (const { file, text } of sources) {
    const sf = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true);
    const walk = (n: ts.Node) => {
      if (
        ts.isCallExpression(n) &&
        ts.isIdentifier(n.expression) &&
        n.expression.text in UPLOAD_INTERCEPTORS
      ) {
        const opts = n.arguments[UPLOAD_INTERCEPTORS[n.expression.text]];
        const optsText = opts ? opts.getText() : '';
        const limited =
          optsText === 'MULTER_UPLOAD_LIMITS' ||
          /\.\.\.\s*MULTER_UPLOAD_LIMITS\b/.test(optsText) ||
          (/\blimits\s*:/.test(optsText) && /\bfileSize\s*:/.test(optsText));
        if (!limited) {
          const line = sf.getLineAndCharacterOfPosition(n.getStart()).line + 1;
          findings.push(`upload_without_limits|${file}|${line}`);
        }
      }
      n.forEachChild(walk);
    };
    walk(sf);
  }
  return findings;
}

function pageSizeFingerprints(
  files: readonly string[],
  root: string,
): string[] {
  return dtoBoundFindings(files, root)
    .filter((f) => f.rule === 'page_size_over_100')
    .map((f) => f.fingerprint);
}

/** Errors class-validator reports for `limit` after query-string transformation. */
function limitErrors(cls: new () => object, limit: string): string[] {
  const instance = plainToInstance(cls, { limit });
  return validateSync(instance)
    .filter((e) => e.property === 'limit')
    .flatMap((e) => Object.keys(e.constraints ?? {}));
}

// ---------------------------------------------------------- end of checks --

const SRC = path.resolve(__dirname, '..', '..');
const BASELINE = JSON.parse(
  fs.readFileSync(
    path.join(__dirname, 'route-inventory.baseline.json'),
    'utf8',
  ),
) as { dtoBounds: string[] };
const allSources = listSourceFiles(SRC, /\.ts$/);
const dtoFiles = allSources.filter((f) => /\.dtos?\.ts$/.test(f));
const controllers = allSources.filter((f) => f.endsWith('.controller.ts'));

describe('FR-014 list page size is capped at 100 (repo-wide, every list query DTO)', () => {
  it('no page-size field lacks a literal @Max <= 100 beyond the ratchet baseline', () => {
    const findings = pageSizeFingerprints(dtoFiles, SRC).map((fingerprint) => ({
      rule: 'page_size_over_100' as const,
      fingerprint,
    }));
    const baseline = BASELINE.dtoBounds.filter((f) =>
      f.startsWith('page_size_over_100|'),
    );
    const { added, stale } = compareWithBaseline(findings, baseline);
    expect(added).toEqual([]);
    expect(stale).toEqual([]);
  });

  it.each([
    ['PaginationQueryDto', PaginationQueryDto],
    ['OffsetPaginationQueryDto', OffsetPaginationQueryDto],
    ['PageWindowQueryDto', PageWindowQueryDto],
    ['CursorListQueryDto', CursorListQueryDto],
    ['CappedListQueryDto', CappedListQueryDto],
    ['GradeRevisionHistoryQueryDto', GradeRevisionHistoryQueryDto],
    ['SportsEventsQueryDto', SportsEventsQueryDto],
    ['EventFeedQueryDto', EventFeedQueryDto],
    ['SmsMessagesQueryDto', SmsMessagesQueryDto],
  ] as [string, new () => object][])(
    '%s accepts limit=100 and refuses limit=101',
    (_name, cls) => {
      expect(limitErrors(cls, String(LIST_PAGE_MAX))).toEqual([]);
      expect(limitErrors(cls, String(LIST_PAGE_MAX + 1))).toContain('max');
      expect(limitErrors(cls, '0')).toContain('min');
    },
  );

  it('SportsEventsQueryDto refuses a non-integer limit instead of truncating it', () => {
    expect(limitErrors(SportsEventsQueryDto, '15abc').length).toBeGreaterThan(
      0,
    );
    expect(limitErrors(SportsEventsQueryDto, '1.5').length).toBeGreaterThan(0);
  });
});

describe('FR-014 / FR-015 every body, upload and query size has an explicit cap', () => {
  it('every body-carrying handler resolves a cap between 1 byte and the transport ceiling', () => {
    expect(DEFAULT_JSON_BODY_CAP_BYTES).toBe(1024 * 1024);
    expect(TRANSPORT_BODY_CEILING_BYTES).toBe(10 * 1024 * 1024);
    const entries = inventoryControllers(controllers, SRC);
    const bodyCarrying = entries.filter(
      (e) =>
        e.method === 'POST' ||
        e.method === 'PUT' ||
        e.method === 'PATCH' ||
        e.bodyType !== null,
    );
    expect(bodyCarrying.length).toBeGreaterThan(500);
    for (const e of bodyCarrying) {
      expect(e.bodyCapBytes).toBe(resolveBodyCap(e.method, e.path));
      expect(e.bodyCapBytes).toBeGreaterThan(0);
      expect(e.bodyCapBytes).toBeLessThanOrEqual(TRANSPORT_BODY_CEILING_BYTES);
    }
  });

  it('the body cap middleware runs before the 10 MB transport parsers', () => {
    const setup = fs.readFileSync(path.join(SRC, 'app-setup.ts'), 'utf8');
    const cap = setup.indexOf('app.use(createBodyCapMiddleware())');
    const json = setup.indexOf('app.use(express.json(');
    const urlencoded = setup.indexOf('app.use(express.urlencoded(');
    expect(cap).toBeGreaterThan(-1);
    expect(cap).toBeLessThan(json);
    expect(cap).toBeLessThan(urlencoded);
  });

  describe('behaviour: configureApp answers 413 from the cap before the 10 MB parsers read the body', () => {
    @Controller('fr014-body-cap-probe')
    class BodyCapProbeController {
      @Post()
      echo(@Req() req: { body?: Record<string, unknown> }): { keys: number } {
        return { keys: Object.keys(req.body ?? {}).length };
      }
    }
    let app: INestApplication;
    const saved = process.env.VERCEL_ENV;
    beforeAll(async () => {
      const moduleRef = await Test.createTestingModule({
        controllers: [BodyCapProbeController],
      }).compile();
      // Same construction as the deployed entries: rawBody on, default parsers.
      app = moduleRef.createNestApplication({ rawBody: true, logger: false });
      process.env.VERCEL_ENV = 'preview';
      try {
        configureApp(app, { skipCors: true });
      } finally {
        if (saved === undefined) delete process.env.VERCEL_ENV;
        else process.env.VERCEL_ENV = saved;
      }
      await app.init();
    });
    afterAll(async () => {
      await app.close();
    });

    it('refuses a JSON body over the 1 MB default cap although it is under the 10 MB transport ceiling', async () => {
      const oversized = { pad: 'x'.repeat(DEFAULT_JSON_BODY_CAP_BYTES + 1024) };
      const res = await request(app.getHttpServer())
        .post('/api/v1/fr014-body-cap-probe')
        .set('Content-Type', 'application/json')
        .send(JSON.stringify(oversized));
      expect(res.status).toBe(413);
    });

    it('parses a body under the cap and reaches the handler', async () => {
      const res = await request(app.getHttpServer())
        .post('/api/v1/fr014-body-cap-probe')
        .set('Content-Type', 'application/json')
        .send(JSON.stringify({ a: 1, b: 2 }));
      expect(res.status).toBe(201);
      expect(res.body).toEqual({ keys: 2 });
    });
  });

  it('every multipart interceptor passes explicit multer limits', () => {
    expect(MULTER_UPLOAD_LIMITS.limits.fileSize).toBe(MAX_UPLOAD_BYTES);
    expect(MAX_UPLOAD_BYTES).toBeLessThanOrEqual(50 * 1024 * 1024);
    expect(MULTER_UPLOAD_LIMITS.limits.files).toBe(1);
    const sources = allSources
      .map((file) => ({
        file: path.relative(SRC, file),
        text: fs.readFileSync(file, 'utf8'),
      }))
      .filter((s) =>
        /(File|Files|AnyFiles|FileFields)Interceptor\(/.test(s.text),
      );
    expect(sources.length).toBeGreaterThan(0);
    expect(uploadLimitFindings(sources)).toEqual([]);
  });

  it('the query string stays inside the default Node header cap (no maxHeaderSize override)', () => {
    const raised = allSources
      .filter((file) => /maxHeaderSize/.test(fs.readFileSync(file, 'utf8')))
      .map((file) => path.relative(SRC, file));
    expect(raised).toEqual([]);
  });
});

describe('FR-014 checks (mutation proof on fixtures)', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'f79-fr014-'));
  afterAll(() => fs.rmSync(dir, { recursive: true, force: true }));
  const GOOD_DTO = `export class ListThingsQueryDto {
    @IsOptional() @IsInt() @Min(1) @Max(100) limit?: number;
    @IsOptional() @IsInt() @Min(1) @Max(50) pageSize?: number;
  }`;

  function scanDto(text: string): string[] {
    const file = path.join(dir, 'things.dto.ts');
    fs.writeFileSync(file, text);
    return pageSizeFingerprints([file], dir);
  }

  it('a capped list DTO passes', () => {
    expect(scanDto(GOOD_DTO)).toEqual([]);
  });

  it.each([
    ['a cap over 100', '@Max(100) limit', '@Max(101) limit'],
    [
      'a cap the inventory cannot read',
      '@Max(100) limit',
      '@Max(PAGE_MAX) limit',
    ],
    ['a missing cap', '@Max(100) limit', 'limit'],
  ])('mutation: %s is named, restore clears it', (_label, from, to) => {
    expect(GOOD_DTO.includes(from)).toBe(true);
    expect(scanDto(GOOD_DTO.replace(from, to))).toEqual([
      'page_size_over_100|things.dto.ts|ListThingsQueryDto.limit',
    ]);
    expect(scanDto(GOOD_DTO)).toEqual([]);
  });

  const GOOD_UPLOAD = `@Controller('docs')
  export class DocsController {
    @Post() @UseInterceptors(FileInterceptor('file', MULTER_UPLOAD_LIMITS)) one() {}
    @Post('many') @UseInterceptors(FilesInterceptor('files', 5, { ...MULTER_UPLOAD_LIMITS })) many() {}
    @Post('any') @UseInterceptors(AnyFilesInterceptor({ limits: { fileSize: 1024, files: 1 } })) any() {}
  }`;

  it('limited interceptors pass; each unlimited one is named', () => {
    const scan = (text: string) =>
      uploadLimitFindings([{ file: 'docs.controller.ts', text }]);
    expect(scan(GOOD_UPLOAD)).toEqual([]);
    for (const [from, to, line] of [
      [
        "FileInterceptor('file', MULTER_UPLOAD_LIMITS)",
        "FileInterceptor('file')",
        3,
      ],
      ['{ ...MULTER_UPLOAD_LIMITS }', '{ dest: "/x" }', 4],
      [
        '{ limits: { fileSize: 1024, files: 1 } }',
        '{ limits: { files: 1 } }',
        5,
      ],
    ] as [string, string, number][]) {
      expect(GOOD_UPLOAD.includes(from)).toBe(true);
      expect(scan(GOOD_UPLOAD.replace(from, to))).toEqual([
        `upload_without_limits|docs.controller.ts|${line}`,
      ]);
    }
    expect(scan(GOOD_UPLOAD)).toEqual([]);
  });

  it('class-validator refuses a page size over 100 on a fixture DTO and accepts it when capped', () => {
    expect(limitErrors(PageWindowQueryDto, '1000')).toContain('max');
    expect(limitErrors(PageWindowQueryDto, '100')).toEqual([]);
  });
});
