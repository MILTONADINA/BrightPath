import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { readdirSync, readFileSync, statSync } from 'fs';
import { join } from 'path';
import request from 'supertest';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { LEGACY_FILE_CONTROLLERS } from './legacy-file-path-registry';
import { enumerateLegacyHandlers } from './legacy-file-path-enumeration.helper';
import { DomainExceptionFilterForTests } from './legacy-file-path-test-filter';

function controllerFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((n) => {
    const p = join(dir, n);
    if (statSync(p).isDirectory()) return controllerFiles(p);
    return /\.controller\.ts$/.test(n) ? [p] : [];
  });
}

/** Exact typed denials raised by a guard that runs before the legacy marker. */
const EARLIER_TYPED_DENIAL: Record<string, { status: number; code: string }> = {
  'StorageController.upload': { status: 403, code: 'OPERATION.NOT_PERMITTED' },
  'AssignmentFileUploadsController.uploadAssignmentFile': {
    status: 403,
    code: 'LMS.ASSIGNMENT.LEGACY_PATH_DENIED',
  },
  'AssignmentFileUploadsController.uploadSubmissionFile': {
    status: 403,
    code: 'LMS.ASSIGNMENT.LEGACY_PATH_DENIED',
  },
};

/** US-54.1 / SC-001: enumerate and call every legacy handler. */
describe('US-54.1 every legacy publication handler is closed (SC-001)', () => {
  const handlers = enumerateLegacyHandlers();

  it('enumeration is non-vacuous and covers storage, assignments, lms, content, academic', () => {
    expect(handlers.length).toBeGreaterThanOrEqual(9);
    const names = new Set(handlers.map((h) => h.controller));
    expect(names.size).toBe(LEGACY_FILE_CONTROLLERS.length);
  });

  it('every controller file that uses FileInterceptor is in the legacy registry', () => {
    const registered = new Set(LEGACY_FILE_CONTROLLERS.map((c) => c.name));
    const root = join(__dirname, '..');
    const offenders = controllerFiles(root).filter((f) => {
      const src = readFileSync(f, 'utf8');
      if (!/FileInterceptor\(/.test(src)) return false;
      const cls = /export class (\w+)/.exec(src)?.[1] ?? '';
      return !registered.has(cls);
    });
    expect(offenders).toEqual([]);
  });

  it('every FileInterceptor handler of a registered controller is legacy-marked', () => {
    expect(Array.from(LEGACY_FILE_CONTROLLERS).length).toBeGreaterThan(0);
    for (const controller of LEGACY_FILE_CONTROLLERS) {
      const proto = controller.prototype as unknown as Record<string, object>;
      for (const name of Object.getOwnPropertyNames(proto)) {
        const fn = proto[name];
        if (name === 'constructor' || typeof fn !== 'function') continue;
        const interceptors: unknown[] =
          Reflect.getMetadata('__interceptors__', fn) ?? [];
        if (interceptors.length === 0) continue;
        expect({
          name,
          marked: Reflect.getMetadata('legacyFilePathClosed', fn),
        }).toEqual({ name, marked: true });
      }
    }
  });

  describe('direct calls with a valid session', () => {
    let app: INestApplication;
    beforeAll(async () => {
      const moduleRef = await Test.createTestingModule({
        controllers: [...LEGACY_FILE_CONTROLLERS],
      })
        .useMocker(
          () =>
            new Proxy(
              {},
              { get: (_t, k) => (k === 'then' ? undefined : jest.fn()) },
            ),
        )
        .overrideGuard(SupabaseGuard)
        .useValue({
          canActivate: (c: {
            switchToHttp: () => { getRequest: () => Record<string, unknown> };
          }) => {
            c.switchToHttp().getRequest().user = { sub: 'user-1' };
            return true;
          },
        })
        .overrideGuard(RolesGuard)
        .useValue({ canActivate: () => true })
        .compile();
      app = moduleRef.createNestApplication();
      app.useGlobalFilters(new DomainExceptionFilterForTests());
      await app.init();
    });
    afterAll(async () => app.close());

    it.each(handlers.map((h) => [`${h.controller}.${h.handler}`, h] as const))(
      '%s answers a typed denial and publishes nothing',
      async (_label, h) => {
        const res = await request(app.getHttpServer())
          [h.method](h.path)
          .attach('file', Buffer.from('%PDF-1.4 x'), 'x.pdf');
        // FR-001 independent test: a typed profile-disabled or
        // lifecycle-required outcome. Handlers whose earlier, more specific
        // denial (feature 40 upload admission, feature 64 retired LMS path)
        // fires first keep that exact typed outcome; the rest are closed by
        // the legacy-file-path guard.
        expect({ status: res.status, code: res.body.code }).toEqual(
          EARLIER_TYPED_DENIAL[`${h.controller}.${h.handler}`] ?? {
            status: 404,
            code: 'RELEASE.OPERATION.DISABLED',
          },
        );
        expect(JSON.stringify(res.body)).not.toMatch(
          /https?:\/\/|getPublicUrl/,
        );
      },
    );
  });
});
