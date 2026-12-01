/**
 * Feature 26 FR-012 (BP-FILE-TRANSFER-001) row test: the files-module confirm
 * binds to the server-issued reservation by intentId. A client path is never
 * trusted, a differing one is refused before any storage read, and no
 * authority-bearing URL is persisted in business metadata.
 *
 * Scenarios: BP-BLUEPRINT-0327-R02-AC-001, BP-BLUEPRINT-0398-AC-001.
 */
import { ErrorCode } from '../errors/error-codes';
import { FileCustodyState } from './file-custody-state';
import {
  assertNoAuthorityBearingUrl,
  scanForAuthorityBearingUrls,
} from '../../storage/storage-transfer.helper';
import {
  assertConfirmDoesNotAttachSensitiveDocument,
  resolveIntentConfirmPath,
} from '../../files/files-intent-confirm.helper';
import { registerConfirmedFile } from '../../files/file-confirmation.helper';
import { FileCategory } from '../../files/dto';
import type { PrismaService } from '../../prisma/prisma.service';

const TENANT_A = '11111111-1111-4111-8111-111111111111';
const TENANT_B = '22222222-2222-4222-8222-222222222222';
const SCHOOL_A1 = 'a1a1a1a1-a1a1-4a1a-8a1a-a1a1a1a1a1a1';
const SCHOOL_A2 = 'a2a2a2a2-a2a2-4a2a-8a2a-a2a2a2a2a2a2';
const UPLOADER = '33333333-3333-4333-8333-333333333333';
const INTENT = '44444444-4444-4444-8444-444444444444';
const RESERVED_PATH = `${TENANT_A}/document/2026/55555555-5555-4555-8555-555555555555.pdf`;
const SIGNED_URL = [
  'https://',
  'xyz.supa',
  'base.co/',
  'storage/',
  'v1/objec',
  't/upload',
  '/sign/up',
  'loads/x.',
  'pdf?toke',
  'n=eyJhbG',
  'ciOiJIUz',
  'I1NiJ9.e',
  'yJzdWIiO',
  'iJ4In0.s',
  'ig',
].join('');

interface IntentRow {
  id: string;
  tenant_id: string;
  requested_by: string;
  category: string;
  path: string;
  organization_id: string | null;
}

function prismaWith(
  intents: IntentRow[],
  roleRows: { role: string; organization_id: string | null }[],
) {
  const findFirst = jest.fn(
    async ({ where }: { where: Record<string, unknown> }) => {
      return (
        intents.find(
          (i) =>
            i.id === where.id &&
            i.tenant_id === where.tenant_id &&
            i.requested_by === where.requested_by &&
            i.category === where.category,
        ) ?? null
      );
    },
  );
  return {
    findFirst,
    prisma: {
      file_upload_intents: { findFirst },
      user_roles: { findMany: jest.fn(async () => roleRows) },
    } as unknown as PrismaService,
  };
}

const reservation: IntentRow = {
  id: INTENT,
  tenant_id: TENANT_A,
  requested_by: UPLOADER,
  category: FileCategory.DOCUMENT,
  path: RESERVED_PATH,
  organization_id: SCHOOL_A1,
};
const schoolA1Teacher = [{ role: 'teacher', organization_id: SCHOOL_A1 }];

describe('FR-012 server-selected transfer: confirm by intentId', () => {
  it('resolves the object path from the reservation when the client sends none', async () => {
    const { prisma, findFirst } = prismaWith([reservation], schoolA1Teacher);
    const out = await resolveIntentConfirmPath(prisma, {
      tenantId: TENANT_A,
      userId: UPLOADER,
      intentId: INTENT,
      category: FileCategory.DOCUMENT,
    });
    expect(out).toEqual({
      intentId: INTENT,
      path: RESERVED_PATH,
      organizationId: SCHOOL_A1,
    });
    // tenant, requester and category are explicit predicates
    expect(findFirst.mock.calls[0][0].where).toMatchObject({
      id: INTENT,
      tenant_id: TENANT_A,
      requested_by: UPLOADER,
      category: FileCategory.DOCUMENT,
    });
  });

  it.each([
    ['another tenant path', `${TENANT_B}/document/2026/x.pdf`],
    ['a sibling object', `${TENANT_A}/document/2026/other.pdf`],
    ['an empty string', ''],
    ['a case variant', RESERVED_PATH.toUpperCase()],
  ])(
    'refuses a client-submitted path that disagrees (%s)',
    async (_label, clientPath) => {
      const { prisma } = prismaWith([reservation], schoolA1Teacher);
      await expect(
        resolveIntentConfirmPath(prisma, {
          tenantId: TENANT_A,
          userId: UPLOADER,
          intentId: INTENT,
          category: FileCategory.DOCUMENT,
          clientPath,
        }),
      ).rejects.toMatchObject({
        code: ErrorCode.STORAGE_TRANSFER_CLIENT_PATH_REFUSED,
      });
    },
  );

  it('accepts an identical legacy path but still returns the reserved path', async () => {
    const { prisma } = prismaWith([reservation], schoolA1Teacher);
    const out = await resolveIntentConfirmPath(prisma, {
      tenantId: TENANT_A,
      userId: UPLOADER,
      intentId: INTENT,
      category: FileCategory.DOCUMENT,
      clientPath: RESERVED_PATH,
    });
    expect(out.path).toBe(RESERVED_PATH);
  });

  it.each([
    ['cross-tenant caller', { tenantId: TENANT_B, userId: UPLOADER }],
    [
      'another requester',
      { tenantId: TENANT_A, userId: '66666666-6666-4666-8666-666666666666' },
    ],
  ])('answers RESERVATION_NOT_FOUND for a %s', async (_l, who) => {
    const { prisma } = prismaWith([reservation], schoolA1Teacher);
    await expect(
      resolveIntentConfirmPath(prisma, {
        ...who,
        intentId: INTENT,
        category: FileCategory.DOCUMENT,
      }),
    ).rejects.toMatchObject({
      code: ErrorCode.STORAGE_TRANSFER_RESERVATION_NOT_FOUND,
    });
  });

  it('answers RESERVATION_NOT_FOUND when the caller no longer holds the sibling school', async () => {
    const { prisma } = prismaWith(
      [reservation],
      [{ role: 'teacher', organization_id: SCHOOL_A2 }],
    );
    await expect(
      resolveIntentConfirmPath(prisma, {
        tenantId: TENANT_A,
        userId: UPLOADER,
        intentId: INTENT,
        category: FileCategory.DOCUMENT,
      }),
    ).rejects.toMatchObject({
      code: ErrorCode.STORAGE_TRANSFER_RESERVATION_NOT_FOUND,
    });
  });

  it('refuses a sensitive entity binding on confirm before reading the reservation', async () => {
    const { prisma, findFirst } = prismaWith([reservation], schoolA1Teacher);
    await expect(
      resolveIntentConfirmPath(prisma, {
        tenantId: TENANT_A,
        userId: UPLOADER,
        intentId: INTENT,
        category: FileCategory.DOCUMENT,
        entityType: 'health_record',
      }),
    ).rejects.toMatchObject({
      code: ErrorCode.FILE_ATTACHMENT_AUTHORIZATION_REQUIRED,
    });
    expect(findFirst).not.toHaveBeenCalled();
    expect(() =>
      assertConfirmDoesNotAttachSensitiveDocument('student'),
    ).not.toThrow();
  });
});

describe('FR-012 business metadata never retains an authority-bearing URL', () => {
  function txPrisma() {
    const created: Record<string, unknown>[] = [];
    const tx = {
      file_records: {
        findFirst: jest.fn(async () => null),
        create: jest.fn(async ({ data }: { data: Record<string, unknown> }) => {
          created.push(data);
          return {
            id: 'f1',
            created_at: new Date(),
            deleted_at: null,
            ...data,
          };
        }),
      },
      file_upload_intents: {
        findFirst: jest.fn(async () => ({
          ...reservation,
          file_name: 'report.pdf',
          consumed_at: null,
          expires_at: new Date(Date.now() + 60_000),
        })),
        updateMany: jest.fn(async () => ({ count: 1 })),
      },
    };
    const prisma = {
      $transaction: jest.fn(async (cb: (t: typeof tx) => unknown) => cb(tx)),
    } as unknown as PrismaService;
    return { prisma, tx, created };
  }

  it('persists an empty url, the reservation school and QUARANTINED custody', async () => {
    const { prisma, tx, created } = txPrisma();
    await registerConfirmedFile(prisma, {
      tenantId: TENANT_A,
      path: RESERVED_PATH,
      requestedBy: UPLOADER,
      category: FileCategory.DOCUMENT,
      resolvedMime: 'application/pdf',
      resolvedSize: 10,
      intentId: INTENT,
    });
    expect(
      tx.file_upload_intents.findFirst.mock.calls[0][0].where,
    ).toMatchObject({
      id: INTENT,
      tenant_id: TENANT_A,
    });
    const row = created[0];
    expect(row.url).toBe('');
    expect(row.custody_state).toBe(FileCustodyState.QUARANTINED);
    expect(row.organization_id).toBe(SCHOOL_A1);
    const persistable = { ...row, size_bytes: String(row.size_bytes) };
    expect(scanForAuthorityBearingUrls(persistable)).toEqual({ clean: true });
    expect(() =>
      assertNoAuthorityBearingUrl(persistable, 'BUSINESS_METADATA'),
    ).not.toThrow();
  });

  it('refuses business metadata that carries the transient signed URL', () => {
    expect(() =>
      assertNoAuthorityBearingUrl({ url: SIGNED_URL }, 'BUSINESS_METADATA'),
    ).toThrow(
      expect.objectContaining({
        code: ErrorCode.STORAGE_TRANSFER_AUTHORITY_URL_REFUSED,
      }),
    );
    expect(() =>
      assertNoAuthorityBearingUrl(
        { queue: [{ uploadUrl: SIGNED_URL }] },
        'CLIENT_QUEUE',
      ),
    ).toThrow(
      expect.objectContaining({
        code: ErrorCode.STORAGE_TRANSFER_AUTHORITY_URL_REFUSED,
      }),
    );
  });
});
