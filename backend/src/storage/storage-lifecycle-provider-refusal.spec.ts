import { Test } from '@nestjs/testing';
import { PrismaService } from '../prisma/prisma.service';
import { SupabaseService } from '../supabase/supabase.service';
import { StorageService } from './storage.service';
import { StorageFilesService } from './storage-files.service';

const tenantId = '00000000-0000-4000-8000-000000000001';
const schoolId = '00000000-0000-4000-8000-000000000002';
const reservationId = '00000000-0000-4000-8000-000000000003';
const sharedResourceId = '00000000-0000-4000-8000-000000000004';
const path = `${tenantId}/document/2026/staging.pdf`;
const caller = {
  tenantId,
  userId: '00000000-0000-4000-8000-000000000005',
  scope: { tenantWide: false, organizationIds: [schoolId] },
};

describe('storage lifecycle: a confirmed reservation is not usable-file authority', () => {
  it.each(
    ['QUARANTINED', 'REJECTED', 'DELETED'].flatMap((state) =>
      ['reservation', 'shared-resource'].flatMap((reference) =>
        ['download', 'signed-url'].map((operation) => ({
          state,
          reference,
          operation,
        })),
      ),
    ),
  )(
    'refuses $state via $reference $operation before provider access',
    async ({ state, reference, operation }) => {
      const recordRead = jest.fn().mockResolvedValue({
        id: 'file-record',
        tenant_id: tenantId,
        organization_id: schoolId,
        path,
        lifecycle_state: state,
        custody_state: state,
        deleted_at: state === 'DELETED' ? new Date() : null,
        promoted_path: null,
        promoted_object_ref: null,
      });
      const prisma = {
        file_upload_intents: {
          findFirst: jest.fn().mockResolvedValue({
            id: reservationId,
            path,
            tenant_id: tenantId,
            organization_id: schoolId,
            consumed_at: new Date(Date.now() - 1000),
            expires_at: new Date(Date.now() + 60000),
          }),
        },
        shared_resources: {
          findFirst: jest.fn().mockResolvedValue({
            id: sharedResourceId,
            organization_id: schoolId,
            is_published: true,
            content: { file_paths: [path] },
          }),
        },
        file_records: { findFirst: recordRead, findUnique: recordRead },
      };
      const download = jest.fn().mockResolvedValue({
        data: new Blob(['quarantined bytes'], { type: 'application/pdf' }),
        error: null,
      });
      const sign = jest.fn().mockResolvedValue({
        data: { signedUrl: 'https://fixture.invalid/staging' },
        error: null,
      });
      const from = jest
        .fn()
        .mockReturnValue({ download, createSignedUrl: sign });
      const module = await Test.createTestingModule({
        providers: [
          StorageService,
          StorageFilesService,
          { provide: PrismaService, useValue: prisma },
          {
            provide: SupabaseService,
            useValue: { getClient: () => ({ storage: { from } }) },
          },
        ],
      }).compile();
      const ref =
        reference === 'reservation' ? { reservationId } : { sharedResourceId };
      try {
        const result =
          operation === 'download'
            ? await module
                .get(StorageFilesService)
                .download(caller, ref)
                .then(
                  () => 'served',
                  () => 'refused',
                )
            : await module
                .get(StorageService)
                .createSignedUrl(caller, ref)
                .then(
                  () => 'signed',
                  () => 'refused',
                );
        console.log(
          `LIFECYCLE_PROBE state=${state} reference=${reference} operation=${operation} result=${result} file_record_reads=${recordRead.mock.calls.length} provider_calls=${from.mock.calls.length}`,
        );
        expect(result).toBe('refused');
        expect(from).not.toHaveBeenCalled();
      } finally {
        await module.close();
      }
    },
  );
});
