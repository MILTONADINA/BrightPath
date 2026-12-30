import { StorageFilesService } from './storage-files.service';
import {
  AUTHORITY_SCAN_LIMITS,
  assertNoAuthorityBearingUrl,
  containsAuthorityBearingUrl,
  isReservationActive,
  scanForAuthorityBearingUrls,
  selectServerObjectPath,
} from './storage-transfer.helper';
import {
  StorageTransferErrorCode,
  StorageTransferException,
} from './storage-transfer.errors';

function codeOf(fn: () => unknown): StorageTransferErrorCode | undefined {
  try {
    fn();
  } catch (e) {
    return (e as StorageTransferException).code;
  }
  return undefined;
}

describe('FR-012 the server selects the object path', () => {
  const reservation = { objectPath: 'tenant-a/assignment/2026/uuid-1.pdf' };

  it('uses the reservation path when the client sends none', () => {
    expect(selectServerObjectPath(reservation)).toBe(reservation.objectPath);
    expect(selectServerObjectPath(reservation, null)).toBe(
      reservation.objectPath,
    );
  });

  it('accepts an identical echo of the server path', () => {
    expect(selectServerObjectPath(reservation, reservation.objectPath)).toBe(
      reservation.objectPath,
    );
  });

  it.each([
    'tenant-b/assignment/2026/uuid-1.pdf',
    'tenant-a/assignment/2026/uuid-2.pdf',
    'TENANT-A/assignment/2026/uuid-1.pdf',
    'tenant-a/assignment/2026/../../tenant-b/x',
    '',
  ])(
    'refuses a present, different client path %p without echoing it',
    (clientPath) => {
      let caught: StorageTransferException | undefined;
      try {
        selectServerObjectPath(reservation, clientPath);
      } catch (e) {
        caught = e as StorageTransferException;
      }
      expect(caught?.code).toBe(StorageTransferErrorCode.CLIENT_PATH_REFUSED);
      expect(caught?.getStatus()).toBe(403);
      expect(JSON.stringify(caught?.getResponse())).not.toContain('tenant-');
    },
  );

  it('a reservation is active only while unconsumed and unexpired', () => {
    const now = new Date('2026-11-12T10:00:00Z');
    expect(
      isReservationActive(
        { consumedAt: null, expiresAt: new Date('2026-11-12T10:01:00Z') },
        now,
      ),
    ).toBe(true);
    expect(
      isReservationActive(
        { consumedAt: now, expiresAt: new Date('2026-11-12T10:01:00Z') },
        now,
      ),
    ).toBe(false);
    expect(isReservationActive({ consumedAt: null, expiresAt: now }, now)).toBe(
      false,
    );
  });
});

describe('FR-012 StorageFilesService derives the confirm path from the bound reservation', () => {
  const findFirst = jest.fn();
  const prisma = {
    profiles: {
      findUnique: jest.fn().mockResolvedValue({ tenant_id: 'tenant-a' }),
    },
    file_upload_intents: { findFirst },
  };
  const from = jest.fn();
  const service = new StorageFilesService(
    prisma as never,
    { getClient: () => ({ storage: { from } }) } as never,
  );

  beforeEach(() => findFirst.mockReset());

  it('predicates tenant, reservation id, requester and liveness', async () => {
    findFirst.mockResolvedValue({ path: 'tenant-a/x/uuid.pdf' });
    await expect(
      service.resolveReservedObjectPath('user-1', 'intent-1'),
    ).resolves.toBe('tenant-a/x/uuid.pdf');
    const where = findFirst.mock.calls[0][0].where;
    expect(where).toMatchObject({
      id: 'intent-1',
      tenant_id: 'tenant-a',
      requested_by: 'user-1',
      consumed_at: null,
    });
    expect(where.expires_at.gt).toBeInstanceOf(Date);
    expect(from).not.toHaveBeenCalled();
  });

  it('refuses a client path that differs from the reservation', async () => {
    findFirst.mockResolvedValue({ path: 'tenant-a/x/uuid.pdf' });
    await expect(
      service.resolveReservedObjectPath(
        'user-1',
        'intent-1',
        'tenant-a/x/other.pdf',
      ),
    ).rejects.toMatchObject({
      code: StorageTransferErrorCode.CLIENT_PATH_REFUSED,
    });
  });

  it('a foreign, consumed, expired or cross-tenant reservation is indistinguishable from absent', async () => {
    findFirst.mockResolvedValue(null);
    await expect(
      service.resolveReservedObjectPath('user-1', 'intent-x'),
    ).rejects.toMatchObject({
      code: StorageTransferErrorCode.RESERVATION_NOT_FOUND,
    });
  });

  it('the legacy client-path upload is disabled', () => {
    expect(codeOf(() => service.upload())).toBe(
      StorageTransferErrorCode.LEGACY_UPLOAD_DISABLED,
    );
    expect(from).not.toHaveBeenCalled();
  });
});

describe('FR-012 business metadata and client queues retain no authority-bearing URL', () => {
  it.each([
    'https://abc.supabase.co/storage/v1/object/sign/shared-resources/t/a.pdf?token=eyJx',
    'https://abc.supabase.co/storage/v1/object/upload/sign/b/t/a.pdf?token=x',
    'https://abc.supabase.co/storage/v1/object/public/shared-resources/t/a.pdf',
    '/storage/v1/object/sign/b/t/a.pdf?token=x',
    'https://bucket.s3.amazonaws.com/k?X-Amz-Algorithm=AWS4&X-Amz-Credential=c&X-Amz-Signature=s',
    'https://storage.googleapis.com/b/k?X-Goog-Signature=s',
    'https://acct.blob.core.windows.net/c/k?sv=2024&se=2026&sp=r&sig=s',
    'https://d.cloudfront.net/k?Expires=1&Signature=s&Key-Pair-Id=k',
    'https://user:pass@files.example.com/k',
    'see attached: https://h.example/k?access_token=t thanks',
    'eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiJ4In0.c2lnbmF0dXJl',
  ])('detects %p', (text) => {
    expect(containsAuthorityBearingUrl(text)).toBe(true);
  });

  it.each([
    'https://brightpath.example/help/files',
    'https://example.com/terms?lang=en',
    'tenant-a/assignment/2026/uuid.pdf',
    'Plain note with no link',
  ])('does not flag %p', (text) => {
    expect(containsAuthorityBearingUrl(text)).toBe(false);
  });

  it('reports JSON pointers, never values', () => {
    const payload = {
      title: 'Homework',
      attachments: [
        {
          name: 'a.pdf',
          link: 'https://x.supabase.co/storage/v1/object/sign/b/k?token=t',
        },
      ],
      nested: { 'https://x/k?sig=1': true },
    };
    const r = scanForAuthorityBearingUrls(payload);
    expect(r).toEqual({
      clean: false,
      pointers: ['/attachments/0/link', '/nested/https:~1~1x~1k?sig=1#key'],
      boundExceeded: false,
    });
    let caught: StorageTransferException | undefined;
    try {
      assertNoAuthorityBearingUrl(payload, 'CLIENT_QUEUE');
    } catch (e) {
      caught = e as StorageTransferException;
    }
    expect(caught?.code).toBe(StorageTransferErrorCode.AUTHORITY_URL_REFUSED);
    expect(caught?.getStatus()).toBe(422);
    expect(JSON.stringify(caught?.getResponse())).not.toContain('token=t');
  });

  it('accepts a clean payload and tolerates cycles', () => {
    const a: Record<string, unknown> = { name: 'ok' };
    a.self = a;
    expect(() =>
      assertNoAuthorityBearingUrl(a, 'BUSINESS_METADATA'),
    ).not.toThrow();
  });

  it('fails closed when the payload exceeds the scan bounds', () => {
    let deep: Record<string, unknown> = { v: 'x' };
    for (let i = 0; i <= AUTHORITY_SCAN_LIMITS.maxDepth + 1; i += 1)
      deep = { d: deep };
    expect(scanForAuthorityBearingUrls(deep)).toMatchObject({
      clean: false,
      boundExceeded: true,
    });
    expect(codeOf(() => assertNoAuthorityBearingUrl(deep, 'EXPORT'))).toBe(
      StorageTransferErrorCode.AUTHORITY_URL_REFUSED,
    );
  });
});
