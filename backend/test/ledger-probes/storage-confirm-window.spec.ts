import { Test } from '@nestjs/testing';
import { PrismaService } from '../../src/prisma/prisma.service';
import { SupabaseService } from '../../src/supabase/supabase.service';
import { FilesUploadService } from '../../src/files/files-upload.service';
import { FileCategory } from '../../src/files/dto';
import { registerConfirmedFile } from '../../src/files/file-confirmation.helper';
import { StorageService } from '../../src/storage/storage.service';
import { StorageFilesService } from '../../src/storage/storage-files.service';

type Intent = {
  id: string;
  path: string;
  tenant_id: string;
  organization_id: string | null;
  file_name: string;
  category: FileCategory;
  expires_at: Date;
  consumed_at: Date | null;
};

// REFUTED probe premise: feature 26 FR-014 and API-FILE-001 require quarantine
// after confirmation, not read authority. Original assertions retained for review.
it('ledger: confirmation-window expiry must not revoke a confirmed file read', async () => {
  jest.useFakeTimers({ now: new Date('2026-12-07T12:00:00Z') });
  let intent: Intent | undefined;
  const tenantId = '00000000-0000-4000-8000-000000000001';
  const userId = '00000000-0000-4000-8000-000000000002';
  const prisma = {
    file_upload_intents: {
      create: jest.fn(
        async ({ data }: { data: Omit<Intent, 'id' | 'consumed_at'> }) => {
          intent = {
            ...data,
            id: '00000000-0000-4000-8000-000000000003',
            consumed_at: null,
          };
          return { id: intent.id };
        },
      ),
      findFirst: jest.fn(
        async ({ where }: { where: { expires_at?: { gt: Date } } }) => {
          if (!intent) return null;
          if (where.expires_at && intent.expires_at <= where.expires_at.gt)
            return null;
          return intent;
        },
      ),
      updateMany: jest.fn(async ({ data }: { data: { consumed_at: Date } }) => {
        if (!intent) return { count: 0 };
        intent.consumed_at = data.consumed_at;
        return { count: 1 };
      }),
    },
    file_records: {
      findFirst: jest.fn().mockResolvedValue(null),
      create: jest.fn(async ({ data }: { data: object }) => ({
        id: 'confirmed-file',
        ...data,
      })),
    },
    $transaction: async (work: (tx: object) => Promise<unknown>) =>
      work(prisma),
  };
  const provider = {
    createSignedUploadUrl: jest.fn().mockResolvedValue({
      data: { signedUrl: 'https://fixture.invalid/upload', token: '' },
      error: null,
    }),
    createSignedUrl: jest.fn().mockResolvedValue({
      data: { signedUrl: 'https://fixture.invalid/read' },
      error: null,
    }),
    download: jest
      .fn()
      .mockResolvedValue({ data: new Blob(['confirmed file']), error: null }),
  };
  const module = await Test.createTestingModule({
    providers: [
      FilesUploadService,
      StorageService,
      StorageFilesService,
      { provide: PrismaService, useValue: prisma },
      {
        provide: SupabaseService,
        useValue: { getClient: () => ({ storage: { from: () => provider } }) },
      },
    ],
  }).compile();
  try {
    const reservation = await module.get(FilesUploadService).requestUploadUrl(
      {
        filename: 'document.pdf',
        mimeType: 'application/pdf',
        fileSize: 14,
        category: FileCategory.DOCUMENT,
      },
      tenantId,
      userId,
    );
    await registerConfirmedFile(module.get(PrismaService), {
      tenantId,
      requestedBy: userId,
      path: reservation.path,
      category: FileCategory.DOCUMENT,
      resolvedMime: 'application/pdf',
      resolvedSize: 14,
      intentId: reservation.intentId,
    });
    expect(prisma.file_records.create).toHaveBeenCalledTimes(1);
    const caller = {
      tenantId,
      userId,
      scope: { tenantWide: true, organizationIds: [] },
    };
    await expect(
      module
        .get(StorageService)
        .createSignedUrl(caller, { reservationId: reservation.intentId }),
    ).resolves.toHaveProperty('signedUrl');
    jest.advanceTimersByTime(601000);
    const outcome = await module
      .get(StorageFilesService)
      .download(caller, { reservationId: reservation.intentId })
      .then(
        () => 'served',
        (error: unknown) =>
          error instanceof Error ? error.message : 'unknown refusal',
      );
    console.log(
      `CONFIRM_WINDOW_PROBE after_601_seconds=${outcome} confirmed_records=${prisma.file_records.create.mock.calls.length}`,
    );
    expect(outcome).toBe('served');
  } finally {
    await module.close();
    jest.useRealTimers();
  }
});
