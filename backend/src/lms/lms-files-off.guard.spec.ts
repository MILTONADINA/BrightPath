import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { LmsFilesOffGuard, lmsFilesDisabledError } from './lms-files-off.guard';
import { LmsMaterialsCreateController } from './lms-materials-create.controller';
import { LmsMaterialsWriteController } from './lms-materials-write.controller';
import { LmsMaterialsController } from './lms-materials.controller';
import { LmsMaterialsCreateService } from './lms-materials-create.service';

type Handler = (...args: never[]) => unknown;
const FILE_ROUTES: Array<[string, Handler]> = [
  [
    'POST /lms/materials/upload',
    LmsMaterialsCreateController.prototype.uploadFile,
  ],
  [
    'GET /lms/materials/:id/download',
    LmsMaterialsWriteController.prototype.getDownloadUrl,
  ],
  [
    'DELETE /lms/materials/:id/file',
    LmsMaterialsController.prototype.deleteMaterialFile,
  ],
];

function expectDisabled(err: unknown): void {
  expect(err).toBeInstanceOf(DomainException);
  const ex = err as DomainException;
  expect(ex.getStatus()).toBe(404);
  expect(ex.getResponse()).toMatchObject({
    code: ErrorCode.RELEASE_OPERATION_DISABLED,
  });
}

describe('FR-008 / FR-009 / US-66.5: material files are off in release 1', () => {
  describe('FR-008: no object-reference source can be minted through the API', () => {
    it('the guard denies with the single registered disabled-operation response', () => {
      let thrown: unknown;
      try {
        new LmsFilesOffGuard().canActivate();
      } catch (e) {
        thrown = e;
      }
      expectDisabled(thrown);
    });

    it('no environment or profile switch turns files on (deny by default)', () => {
      const saved = { ...process.env };
      process.env.LMS_FILES_ENABLED = 'true';
      process.env.FILES_ENABLED = 'true';
      try {
        expect(() => new LmsFilesOffGuard().canActivate()).toThrow(
          DomainException,
        );
      } finally {
        process.env = saved;
      }
    });

    it('lmsFilesDisabledError is the registered RELEASE.OPERATION.DISABLED 404', () => {
      expectDisabled(lmsFilesDisabledError());
    });
  });

  describe('FR-009 / US-66.5: no persisted public URL and no bearer download link', () => {
    it.each(FILE_ROUTES)('%s carries LmsFilesOffGuard', (_route, handler) => {
      expect(Reflect.getMetadata('__guards__', handler)).toContain(
        LmsFilesOffGuard,
      );
    });

    it.each(FILE_ROUTES)(
      '%s documents the 404 disabled response',
      (_route, handler) => {
        const responses = Reflect.getMetadata('swagger/apiResponse', handler);
        expect(responses).toHaveProperty('404');
        expect(responses).not.toHaveProperty('200');
      },
    );

    it('every handler body denies again with no domain read or storage call', async () => {
      const prisma = {
        profiles: { findUnique: jest.fn() },
        course_materials: { findFirst: jest.fn() },
      };
      const supabase = { getClient: jest.fn() };
      const req = { user: { sub: 'u1', tenant_id: 't1' } } as never;
      const create = new LmsMaterialsCreateController(
        new LmsMaterialsCreateService(prisma as never),
      );
      const write = new LmsMaterialsWriteController({} as never);
      const files = new LmsMaterialsController(
        prisma as never,
        supabase as never,
      );
      for (const call of [
        () => create.uploadFile(undefined, req),
        () => write.getDownloadUrl('m1', req),
        () => files.deleteMaterialFile('m1', req),
      ]) {
        expectDisabled(await call().catch((e: unknown) => e));
      }
      expect(prisma.profiles.findUnique).not.toHaveBeenCalled();
      expect(prisma.course_materials.findFirst).not.toHaveBeenCalled();
      expect(supabase.getClient).not.toHaveBeenCalled();
    });
  });
});
