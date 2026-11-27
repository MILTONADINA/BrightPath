import { Test, TestingModule } from '@nestjs/testing';
import { FilesService } from './files.service';
import { FilesStorageService } from './files-storage.service';
import { FilesUploadService } from './files-upload.service';
import { SupabaseService } from '../supabase/supabase.service';
import { PrismaService } from '../prisma/prisma.service';
import { APP_ROLES } from '../auth/app-roles';

/**
 * Non-staff gate on getFile: a caller whose roles are all end-user roles
 * (parent, student) may read only files they uploaded or files linked to their
 * own student record. Every other role — staff, unknown, or empty — reads the
 * file as before. Expected outcomes below are written out explicitly so the
 * spec does not depend on the set it is testing.
 */
const LEARNER_ONLY = [APP_ROLES.PARENT, APP_ROLES.STUDENT] as string[];
const ALL_ROLES = [...(Object.values(APP_ROLES) as string[]), 'made_up_role'];
const PROTOTYPE_NAMES = ['constructor', 'toString', '__proto__'];

describe('FilesService.getFile non-staff gate (by role)', () => {
  let service: FilesService;
  let record: Record<string, unknown>;
  const prisma = {
    file_records: {
      findFirst: jest.fn(() => Promise.resolve(record)),
    },
  };
  const storage = {
    getSignedDownloadUrl: jest.fn().mockResolvedValue('https://signed/dl'),
    toResponse: jest.fn((r: { id: string }, signedUrl?: string) => ({
      id: r.id,
      signedUrl,
    })),
  };

  beforeEach(async () => {
    record = {
      id: 'file-1',
      tenant_id: 'tenant-1',
      path: 'tenant-1/doc/2026/uuid.pdf',
      file_name: 'report.pdf',
      category: 'document',
      url: '',
      entity_type: null,
      entity_id: null,
      uploaded_by: 'uploader-1',
      lifecycle_state: 'USABLE',
      verified_digest: 'd1',
      promoted_digest: 'd1',
      promoted_object_ref: 'tenant-1/file-1/d1',
    };
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        FilesService,
        { provide: SupabaseService, useValue: {} },
        { provide: PrismaService, useValue: prisma },
        { provide: FilesStorageService, useValue: storage },
        { provide: FilesUploadService, useValue: {} },
      ],
    }).compile();
    service = module.get(FilesService);
  });

  afterEach(() => jest.clearAllMocks());

  const readAs = (roles: string[]) =>
    service.getFile('file-1', 'tenant-1', { userId: 'stranger-9', roles });

  const STAFF_OR_UNKNOWN_ROLES = ALL_ROLES.filter(
    (role) => !LEARNER_ONLY.includes(role),
  );

  describe.each(LEARNER_ONLY)(
    'lone learner role %s, file not uploaded by caller',
    (role) => {
      it('is refused as not found', async () => {
        await expect(readAs([role])).rejects.toThrow('not found');
        expect(storage.getSignedDownloadUrl).not.toHaveBeenCalled();
      });
    },
  );

  describe.each(STAFF_OR_UNKNOWN_ROLES)(
    'lone staff or unknown role %s, file not uploaded by caller',
    (role) => {
      it('reads the file', async () => {
        await expect(readAs([role])).resolves.toMatchObject({
          id: 'file-1',
        });
        expect(storage.getSignedDownloadUrl).toHaveBeenCalledTimes(1);
      });
    },
  );

  it.each(PROTOTYPE_NAMES)(
    'treats prototype-named role %s as staff',
    async (role) => {
      await expect(readAs([role])).resolves.toMatchObject({ id: 'file-1' });
    },
  );

  it('a parent plus a staff role is not learner-only', async () => {
    await expect(
      readAs([APP_ROLES.PARENT, APP_ROLES.TEACHER]),
    ).resolves.toMatchObject({ id: 'file-1' });
  });

  it('a student plus an unknown role is not learner-only', async () => {
    await expect(
      readAs([APP_ROLES.STUDENT, 'made_up_role']),
    ).resolves.toMatchObject({ id: 'file-1' });
  });

  it('two end-user roles together are still learner-only', async () => {
    await expect(readAs([APP_ROLES.PARENT, APP_ROLES.STUDENT])).rejects.toThrow(
      'not found',
    );
  });

  it('an empty role set is not learner-only', async () => {
    await expect(readAs([])).resolves.toMatchObject({ id: 'file-1' });
  });

  it('a learner reads a file they uploaded themselves', async () => {
    record.uploaded_by = 'stranger-9';
    await expect(readAs([APP_ROLES.PARENT])).resolves.toMatchObject({
      id: 'file-1',
    });
  });
});
