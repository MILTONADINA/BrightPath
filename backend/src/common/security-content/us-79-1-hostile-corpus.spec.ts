import 'reflect-metadata';
import * as fs from 'fs';
import * as path from 'path';
import {
  ArgumentMetadata,
  ExecutionContext,
  Logger,
  ValidationPipe,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Prisma } from '@prisma/client';
import { IsOptional, IsString, IsUUID, MaxLength } from 'class-validator';
import { AuthorityFieldGuard } from './authority-field.guard';
import {
  BRIGHTPATH_VALIDATION_PIPE_OPTIONS,
  BrightPathValidationPipe,
} from '../validation/brightpath-validation.pipe';
import {
  PRISMA_RAW_CALL,
  RAW_SQL_ALLOWLIST,
  UNSAFE_RAW_API,
} from './raw-sql-allowlist';
import { listSourceFiles } from './route-inventory.helper';
import {
  admitUploadOrThrow,
  NEUTRAL_UPLOAD_MIME,
} from './upload-disposition.helper';
import { admitAssignmentUpload } from '../../assignments/assignment-file-uploads-admission.helper';
import { admitStorageUpload } from '../../storage/storage-upload-admission.helper';
import {
  storeMaterialObject,
  type MaterialUploadClient,
} from '../../lms/lms-material-upload.helper';
import { admitUpload } from '../../content/documents-upload-admission.helper';

/**
 * US-79.1 (BP-BLUEPRINT-0422-AC-001) hostile corpus.
 *
 * Given SQL-like filter text, unknown and authority fields (`role`,
 * `tenant_id`, `__proto__`) and an upload labelled as an image that is an
 * executable, then: the DTO layer (global ValidationPipe whitelist +
 * forbidNonWhitelisted, and AuthorityFieldGuard) rejects the fields with a
 * typed 400; no statement interprets the filter text (tagged-template
 * parameters only, closed Prisma.raw allowlist, no *Unsafe raw API); the
 * upload is refused or quarantined by its detected type on EVERY upload path
 * and never stored or served under a rendering type; and no response or log
 * echoes a hostile value.
 */

const SRC = path.resolve(__dirname, '..', '..');
const read = (rel: string) => fs.readFileSync(path.join(SRC, rel), 'utf8');

const SQLI = [
  "x' OR '1'='1",
  "'; DROP TABLE students; --",
  '1 UNION SELECT password FROM auth.users',
  "admin'--",
];
const HOSTILE_VALUES = ['super_admin', 'tenant-evil-0001', ...SQLI];
const PE = Buffer.concat([
  Buffer.from('MZ'),
  Buffer.from('HOSTILEBYTES-payload'),
]);
const ELF = Buffer.concat([
  Buffer.from([0x7f, 0x45, 0x4c, 0x46]),
  Buffer.from('HOSTILEBYTES'),
]);
const HTML = Buffer.from(
  '<html><script>alert(document.cookie)</script></html>',
);
const HOSTILE_NAME = 'payroll.png.exe';

class Us791FilterDto {
  @IsOptional() @IsString() @MaxLength(200) search?: string;
  @IsOptional() @IsUUID() class_id?: string;
}

const pipe = () =>
  new ValidationPipe({
    whitelist: true,
    forbidNonWhitelisted: true,
    transform: true,
  });
const meta: ArgumentMetadata = {
  type: 'body',
  metatype: Us791FilterDto,
  data: '',
};

const guardCtx = (body: unknown): ExecutionContext =>
  ({
    getType: () => 'http',
    getHandler: () => function handler() {},
    getClass: () => class Controller {},
    switchToHttp: () => ({ getRequest: () => ({ body }) }),
  }) as unknown as ExecutionContext;

async function rejection(
  fn: () => unknown,
): Promise<{ status: number; body: string }> {
  try {
    await fn();
  } catch (e) {
    const err = e as { getStatus: () => number; getResponse: () => unknown };
    return { status: err.getStatus(), body: JSON.stringify(err.getResponse()) };
  }
  throw new Error('expected a rejection');
}

const expectNoEcho = (text: string) => {
  for (const v of HOSTILE_VALUES) expect(text).not.toContain(v);
  expect(text).not.toContain('HOSTILEBYTES');
  expect(text).not.toContain(HOSTILE_NAME);
};

describe('US-79.1 bounded input, safe queries and quarantined uploads (hostile corpus)', () => {
  let warn: jest.SpyInstance;
  beforeEach(() => {
    warn = jest
      .spyOn(Logger.prototype, 'warn')
      .mockImplementation(() => undefined);
    jest.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined);
  });
  afterEach(() => jest.restoreAllMocks());

  describe('SQL-like filter text stays a bound parameter', () => {
    it.each(SQLI)(
      'the DTO admits %p as an opaque string (it is data, not syntax)',
      async (text) => {
        await expect(
          pipe().transform({ search: text }, meta),
        ).resolves.toMatchObject({ search: text });
      },
    );

    it.each(SQLI)(
      'a tagged-template query binds %p as a value, never as SQL text',
      (text) => {
        const q = Prisma.sql`SELECT id FROM students WHERE tenant_id = ${'t1'} AND name ILIKE ${`%${text}%`}`;
        expect(q.values).toEqual(['t1', `%${text}%`]);
        expect(q.sql).not.toContain(text);
        expect(q.strings.join('')).not.toContain(text);
      },
    );

    it('a parameterized $queryRaw call receives the hostile text only in the values slot', async () => {
      const $queryRaw = jest.fn().mockResolvedValue([]);
      const prisma = { $queryRaw };
      const text = SQLI[1];
      await prisma.$queryRaw`SELECT id FROM students WHERE name = ${text}`;
      const [strings, ...values] = $queryRaw.mock.calls[0] as [
        TemplateStringsArray,
        ...unknown[],
      ];
      expect(values).toEqual([text]);
      expect(strings.join('')).not.toContain(text);
    });

    it('no source file uses $queryRawUnsafe/$executeRawUnsafe and every Prisma.raw site is reviewed', () => {
      const files = listSourceFiles(SRC, /\.ts$/).filter(
        (f) =>
          !/\.(spec|test)\.ts$/.test(f) &&
          !f.endsWith(`${path.sep}raw-sql-allowlist.ts`),
      );
      const rel = (f: string) =>
        path.relative(SRC, f).split(path.sep).join('/');
      const allowed = new Set(RAW_SQL_ALLOWLIST.map((e) => e.file));
      const text = (f: string) => fs.readFileSync(f, 'utf8');
      expect(
        files.filter((f) => UNSAFE_RAW_API.test(text(f))).map(rel),
      ).toEqual([]);
      expect(
        files
          .filter((f) => PRISMA_RAW_CALL.test(text(f)))
          .map(rel)
          .filter((f) => !allowed.has(f)),
      ).toEqual([]);
    });
  });

  describe('unknown and authority fields are rejected with a typed 400', () => {
    it('the global ValidationPipe is configured to whitelist and forbid unknown fields', () => {
      // Feature 53 FR-002: the one global pipe is BrightPathValidationPipe.
      const setup = read('app-setup.ts');
      expect(setup).toMatch(
        /useGlobalPipes\(new BrightPathValidationPipe\(\)\)/,
      );
      expect(BRIGHTPATH_VALIDATION_PIPE_OPTIONS.whitelist).toBe(true);
      expect(BRIGHTPATH_VALIDATION_PIPE_OPTIONS.forbidNonWhitelisted).toBe(
        true,
      );
      expect(new BrightPathValidationPipe().brightPathOptions).toBe(
        BRIGHTPATH_VALIDATION_PIPE_OPTIONS,
      );
    });

    it.each([
      [{ search: 'maths', role: 'super_admin' }],
      [{ search: 'maths', tenant_id: 'tenant-evil-0001' }],
      [
        {
          search: SQLI[0],
          is_admin: true,
          organization_id: 'tenant-evil-0001',
        },
      ],
    ])('ValidationPipe rejects %p with 400 and no value echo', async (body) => {
      const r = await rejection(() => pipe().transform(body, meta));
      expect(r.status).toBe(400);
      expectNoEcho(r.body);
    });

    it('a malformed typed field is a 400 that does not echo the hostile value', async () => {
      const r = await rejection(() =>
        pipe().transform({ class_id: SQLI[1] }, meta),
      );
      expect(r.status).toBe(400);
      expectNoEcho(r.body);
    });

    it.each([
      [{ search: 'x', role: 'super_admin' }],
      [{ search: 'x', tenant_id: 'tenant-evil-0001' }],
      [{ items: [{ role: 'super_admin' }] }],
      [JSON.parse('{"search":"x","__proto__":{"role":"super_admin"}}')],
      [
        JSON.parse(
          '{"constructor":{"prototype":{"tenant_id":"tenant-evil-0001"}}}',
        ),
      ],
    ])(
      'AuthorityFieldGuard on a reviewed handler rejects %p with SECURITY.FIELD.NOT_ALLOWED (400)',
      async (body) => {
        const reflector = new Reflector();
        jest
          .spyOn(reflector, 'getAllAndOverride')
          .mockReturnValue({ reviewedExemptions: [] });
        const r = await rejection(() =>
          new AuthorityFieldGuard(reflector).canActivate(guardCtx(body)),
        );
        expect(r.status).toBe(400);
        expect(JSON.parse(r.body).code).toBe('SECURITY.FIELD.NOT_ALLOWED');
        expectNoEcho(r.body);
        expectNoEcho(JSON.stringify(warn.mock.calls));
      },
    );

    it('prototype pollution is rejected even on a handler with no reviewed policy', async () => {
      const r = await rejection(() =>
        new AuthorityFieldGuard(new Reflector()).canActivate(
          guardCtx(JSON.parse('{"__proto__":{"role":"super_admin"}}')),
        ),
      );
      expect(r.status).toBe(400);
      expectNoEcho(r.body);
    });

    it('SQL-like text in a legitimate field passes the authority rule (bound later as a parameter)', () => {
      const reflector = new Reflector();
      jest
        .spyOn(reflector, 'getAllAndOverride')
        .mockReturnValue({ reviewedExemptions: [] });
      expect(
        new AuthorityFieldGuard(reflector).canActivate(
          guardCtx({ search: SQLI[0] }),
        ),
      ).toBe(true);
    });
  });

  describe('a mislabeled executable is refused or quarantined on every upload path', () => {
    const exe = (buffer: Buffer) => ({
      originalname: HOSTILE_NAME,
      mimetype: 'image/png',
      buffer,
      size: buffer.length,
    });

    function lmsClient() {
      const upload = jest.fn().mockResolvedValue({ error: null });
      const client = {
        storage: {
          from: () => ({ upload, getPublicUrl: jest.fn(), remove: jest.fn() }),
        },
      };
      return { client: client as unknown as MaterialUploadClient, upload };
    }

    const refusingPaths: [string, (f: ReturnType<typeof exe>) => unknown][] = [
      ['shared admission', (f) => admitUploadOrThrow(f)],
      ['assignments and submissions', (f) => admitAssignmentUpload(f)],
      ['storage proxy', (f) => admitStorageUpload(f)],
      [
        'lms materials and academic course materials',
        (f) =>
          storeMaterialObject({
            client: lmsClient().client,
            logger: new Logger('t'),
            tenantId: 'tenant-evil-0001',
            file: f,
          }),
      ],
    ];

    describe.each(refusingPaths)('%s', (_name, run) => {
      it.each([[PE], [ELF]])(
        'refuses the executable with 415 and echoes nothing',
        async (bytes) => {
          const r = await rejection(() => run(exe(bytes)));
          expect(r.status).toBe(415);
          expect(JSON.parse(r.body).code).toBe(
            'SECURITY.CONTENT_TYPE.UNSUPPORTED',
          );
          expectNoEcho(r.body);
          expectNoEcho(JSON.stringify(warn.mock.calls));
        },
      );
    });

    it('lms path writes no byte for a refused executable', async () => {
      const { client, upload } = lmsClient();
      await expect(
        storeMaterialObject({
          client,
          logger: new Logger('t'),
          tenantId: 't1',
          file: exe(PE),
        }),
      ).rejects.toBeDefined();
      expect(upload).not.toHaveBeenCalled();
    });

    it('documents path quarantines it as the non-rendering type with an attachment disposition', () => {
      const a = admitUpload(exe(PE));
      expect(a.lifecycleState).toBe('quarantined');
      expect(a.quarantineReason).toBe('executable_content');
      expect(a.storedMime).toBe(NEUTRAL_UPLOAD_MIME);
      expect(a.disposition.startsWith('attachment;')).toBe(true);
      expect(a.safeName).not.toBe(HOSTILE_NAME);
    });

    it.each([
      ['shared admission', () => admitUploadOrThrow(exe(HTML))],
      ['assignments', () => admitAssignmentUpload(exe(HTML)).mimetype],
      ['storage proxy', () => admitStorageUpload(exe(HTML))],
      ['documents', () => admitUpload(exe(HTML)).storedMime],
    ])(
      'script-capable markup labelled as an image is never stored under a rendering type (%s)',
      (_n, run) => {
        expect(run()).toBe(NEUTRAL_UPLOAD_MIME);
      },
    );

    it.each([
      'assignments/assignment-file-uploads.service.ts',
      'lms/lms-material-upload.helper.ts',
      'content/documents-upload-admission.helper.ts',
    ])(
      '%s admits by detected type and never stores the raw client label',
      (rel) => {
        const src = read(rel);
        expect(src).toMatch(
          /admit(AssignmentUpload|UploadOrThrow|StorageUpload|Upload)\(/,
        );
        expect(src).not.toMatch(
          /contentType:\s*(safeContentType|StorageFilesService\.safeContentType)\(\s*file\.mimetype/,
        );
        expect(src).not.toMatch(/contentType:\s*file\.mimetype/);
      },
    );

    it('storage/storage-files.service.ts refuses the client-path upload and never stores the raw client label', () => {
      // Feature 26 FR-012: the legacy proxy upload is disabled (deny by
      // default); bytes arrive only through a server-issued reservation.
      const src = read('storage/storage-files.service.ts');
      expect(src).toMatch(
        /upload\(\):\s*never\s*\{[\s\S]*?refuseLegacyDirectUpload\(/,
      );
      expect(src).not.toMatch(
        /contentType:\s*(safeContentType|StorageFilesService\.safeContentType)\(\s*file\.mimetype/,
      );
      expect(src).not.toMatch(/contentType:\s*file\.mimetype/);
    });
  });
});
