import { Logger } from '@nestjs/common';
import { AssignmentFileUploadsService } from './assignment-file-uploads.service';
import { admitAssignmentUpload } from './assignment-file-uploads-admission.helper';

/**
 * Feature 79 FR-004 (BP-BLUEPRINT-0422-001) on the assignment and submission
 * evidence upload paths: admission by DETECTED type before any byte reaches
 * storage. A PNG-labelled executable is refused (415) and nothing is stored;
 * a label that disagrees with the bytes and script-capable markup are stored,
 * recorded and returned as the non-rendering octet-stream; the rejection log
 * carries no filename, bytes or tenant.
 */

jest.mock('./assignment-grade-authz', () => ({
  assertCanGradeAssignment: jest.fn().mockResolvedValue(undefined),
}));
jest.mock('./assignment-submission-access.helper', () => ({
  assertSubmissionFileMutationAllowed: jest.fn().mockResolvedValue(undefined),
}));
// Feature 65 FR-003 reservation (D3-FILE dormant ceilings) runs BEFORE this
// admission and, under the unactivated dormant policy, refuses every byte
// (FILE.TYPE_NOT_ALLOWED); that composition is proven in
// assignment-file-uploads.service.spec.ts and
// lms-assignment-file-reservation.helper.spec.ts. This spec isolates the
// feature 79 admission that stands behind an admitted reservation.
jest.mock('./assignment-file-upload-guards.helper', () => ({
  ...jest.requireActual('./assignment-file-upload-guards.helper'),
  assertUploadReservation: jest.fn(),
}));
jest.mock('./assignment-file-create.helper', () => ({
  createAssignmentFileLocked: jest.fn(
    async (
      _prisma: unknown,
      a: { fileName: string; fileSize: number; mimeType: string },
    ) => ({
      id: 'file-1',
      file_name: a.fileName,
      file_size: a.fileSize,
      mime_type: a.mimeType,
    }),
  ),
}));

const TENANT = 'tenant-secret-7f3a';
const PNG = Buffer.from([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x01,
]);
const PE = Buffer.concat([
  Buffer.from('MZ'),
  Buffer.from('SECRETBYTES-payload'),
]);
const ELF = Buffer.concat([
  Buffer.from([0x7f, 0x45, 0x4c, 0x46]),
  Buffer.from('SECRETBYTES'),
]);
const HTML = Buffer.from('<html><script>alert(1)</script></html>');
const PDF = Buffer.from('%PDF-1.7\n1 0 obj');

const file = (
  mimetype: string,
  buffer: Buffer,
  originalname = 'holiday-photo.png',
) => ({
  originalname,
  mimetype,
  buffer,
  size: buffer.length,
});

function setup() {
  const upload = jest.fn().mockResolvedValue({ error: null });
  const getPublicUrl = jest
    .fn()
    .mockReturnValue({ data: { publicUrl: 'https://cdn/obj' } });
  const remove = jest.fn().mockResolvedValue({ error: null });
  const prisma = {
    profiles: {
      findUnique: jest.fn().mockResolvedValue({ tenant_id: TENANT }),
    },
    lms_assignments: {
      findFirst: jest.fn().mockResolvedValue({
        id: 'asg-1',
        created_by: 'u1',
        class_id: 'c1',
        subject_id: 's1',
      }),
    },
    assignment_files: { count: jest.fn().mockResolvedValue(0) },
    submission_files: {
      count: jest.fn().mockResolvedValue(0),
      create: jest.fn(async ({ data }: { data: Record<string, unknown> }) => ({
        id: 'sf-1',
        file_name: data.file_name,
        file_size: data.file_size,
        mime_type: data.mime_type,
      })),
    },
  };
  const supabase = {
    getClient: () => ({
      storage: { from: () => ({ upload, getPublicUrl, remove }) },
    }),
  };
  // F65 FR-003 / OWNER-FILE-001: files are disabled in the first-school
  // profile; FR-004 admission governs a profile that enables file purposes.
  const service = new AssignmentFileUploadsService(
    prisma as never,
    supabase as never,
    {
      filePurposesEnabled: true,
    },
  );
  const disabled = new AssignmentFileUploadsService(
    prisma as never,
    supabase as never,
  );
  return { service, disabled, prisma, upload, getPublicUrl };
}

const uploads = [
  [
    'uploadAssignmentFile',
    (s: AssignmentFileUploadsService, f: ReturnType<typeof file>) =>
      s.uploadAssignmentFile('u1', 'asg-1', f, ['teacher']),
  ],
  [
    'uploadSubmissionFile',
    (s: AssignmentFileUploadsService, f: ReturnType<typeof file>) =>
      s.uploadSubmissionFile('u1', 'sub-1', f, ['student']),
  ],
] as const;

describe('FR-004 assignment upload admission by detected type', () => {
  let warn: jest.SpyInstance;
  beforeEach(() => {
    warn = jest
      .spyOn(Logger.prototype, 'warn')
      .mockImplementation(() => undefined);
  });
  afterEach(() => {
    warn.mockRestore();
    jest.clearAllMocks();
  });

  describe.each(uploads)('%s', (_name, run) => {
    it('is refused as a disabled operation before any read or storage in the default profile (OWNER-FILE-001)', async () => {
      const { disabled, prisma, upload } = setup();
      await expect(run(disabled, file('image/png', PNG))).rejects.toMatchObject(
        {
          status: 404,
          response: { code: 'RELEASE.OPERATION.DISABLED' },
        },
      );
      expect(prisma.profiles.findUnique).not.toHaveBeenCalled();
      expect(upload).not.toHaveBeenCalled();
    });

    it.each([
      ['image/png', PE],
      ['image/jpeg', ELF],
      ['application/pdf', PE],
    ])(
      'refuses a %p-labelled executable with 415 before storage',
      async (label, bytes) => {
        const { service, upload, prisma } = setup();
        await expect(run(service, file(label, bytes))).rejects.toMatchObject({
          status: 415,
          response: { code: 'SECURITY.CONTENT_TYPE.UNSUPPORTED' },
        });
        expect(upload).not.toHaveBeenCalled();
        expect(prisma.submission_files.create).not.toHaveBeenCalled();
      },
    );

    it('stores, records and returns a matching label as the DETECTED type', async () => {
      const { service, upload } = setup();
      const res = await run(service, file('image/png; charset=binary', PNG));
      expect(upload.mock.calls[0][2]).toEqual({
        contentType: 'image/png',
        upsert: false,
      });
      expect(res.type).toBe('image/png');
    });

    it.each([
      ['image/jpeg', PNG],
      ['application/pdf', PNG],
      ['image/png', PDF],
      ['', PNG],
    ])(
      'stores a %p label over mismatched bytes as octet-stream',
      async (label, bytes) => {
        const { service, upload } = setup();
        const res = await run(service, file(label, bytes));
        expect(upload.mock.calls[0][2]).toEqual({
          contentType: 'application/octet-stream',
          upsert: false,
        });
        expect(res.type).toBe('application/octet-stream');
      },
    );

    it('neutralizes script-capable markup even when labelled as an image', async () => {
      const { service, upload } = setup();
      const res = await run(service, file('image/png', HTML, 'evil.html'));
      expect(upload.mock.calls[0][2].contentType).toBe(
        'application/octet-stream',
      );
      expect(res.type).toBe('application/octet-stream');
    });

    it('never stores the client label for text/html', async () => {
      const { service, upload } = setup();
      await run(service, file('text/html', Buffer.from('plain words only')));
      expect(upload.mock.calls[0][2].contentType).toBe(
        'application/octet-stream',
      );
    });

    it('logs the rejection class only: no filename, bytes or tenant', async () => {
      const { service } = setup();
      await expect(
        run(service, file('image/png', PE, 'invoice-final.png')),
      ).rejects.toBeDefined();
      const logged = JSON.stringify(warn.mock.calls);
      expect(logged).toContain('file.rejected');
      expect(logged).toContain('executable_content');
      expect(logged).not.toContain('invoice-final');
      expect(logged).not.toContain('SECRETBYTES');
      expect(logged).not.toContain(TENANT);
    });
  });

  it('admitAssignmentUpload returns a copy carrying the stored type, leaving the input untouched', () => {
    const input = file('image/jpeg', PNG);
    const admitted = admitAssignmentUpload(input);
    expect(admitted.mimetype).toBe('application/octet-stream');
    expect(admitted.buffer).toBe(input.buffer);
    expect(input.mimetype).toBe('image/jpeg');
  });
});
