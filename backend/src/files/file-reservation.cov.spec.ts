import {
  FileReservationService,
  OPEN_RESERVATION_QUOTA,
} from './file-reservation.service';
import * as authority from './file-lifecycle-authority.helper';

const scope = {
  tenantId: 'tn',
  organizationId: 'org',
  actorId: 'actor',
} as any;
const base = {
  category: 'document',
  fileName: 'a.pdf',
  mimeType: 'application/pdf',
  sizeBytes: 10,
} as any;

function world(createImpl?: jest.Mock) {
  const prisma: any = {
    file_upload_intents: {
      findFirst: jest.fn().mockResolvedValue(null),
      count: jest.fn().mockResolvedValue(0),
      create: createImpl ?? jest.fn().mockResolvedValue({ id: 'res-1' }),
    },
  };
  const store = {
    createUploadCapability: jest
      .fn()
      .mockResolvedValue({ url: 'https://upload' }),
  };
  return {
    prisma,
    store,
    service: new FileReservationService(prisma, store as any),
  };
}

describe('FileReservationService refusals', () => {
  beforeEach(() =>
    jest
      .spyOn(authority, 'assertFileLifecycleAuthority')
      .mockResolvedValue(undefined as never),
  );
  afterEach(() => jest.restoreAllMocks());

  it('refuses an oversized file before any quota read or capability', async () => {
    const { service, prisma, store } = world();
    await expect(
      service.reserve(scope, { ...base, sizeBytes: Number.MAX_SAFE_INTEGER }),
    ).rejects.toMatchObject({
      code: 'FILE.SIZE_EXCEEDED',
    });
    expect(prisma.file_upload_intents.count).not.toHaveBeenCalled();
    expect(store.createUploadCapability).not.toHaveBeenCalled();
  });

  it('refuses a disallowed mime type for the category', async () => {
    const { service, store } = world();
    await expect(
      service.reserve(scope, { ...base, mimeType: 'application/x-msdownload' }),
    ).rejects.toMatchObject({
      code: expect.stringContaining('TYPE'),
    });
    expect(store.createUploadCapability).not.toHaveBeenCalled();
  });

  it('refuses at the open-reservation quota for the tenant', async () => {
    const { service, prisma } = world();
    prisma.file_upload_intents.count.mockResolvedValue(OPEN_RESERVATION_QUOTA);
    await expect(service.reserve(scope, base)).rejects.toMatchObject({
      code: expect.stringContaining('QUOTA'),
    });
    expect(
      prisma.file_upload_intents.count.mock.calls[0][0].where,
    ).toMatchObject({ tenant_id: 'tn', consumed_at: null });
  });

  it('rethrows a non-unique create error and a unique error without an intent', async () => {
    const boom = Object.assign(new Error('db down'), { code: 'P1001' });
    await expect(
      world(jest.fn().mockRejectedValue(boom)).service.reserve(scope, {
        ...base,
        intentId: 'i',
      }),
    ).rejects.toBe(boom);
    const unique = Object.assign(new Error('unique'), { code: 'P2002' });
    await expect(
      world(jest.fn().mockRejectedValue(unique)).service.reserve(scope, base),
    ).rejects.toBe(unique);
  });

  it('rethrows the unique error when the racing winner cannot be found', async () => {
    const unique = Object.assign(new Error('unique'), { code: 'P2002' });
    const { service } = world(jest.fn().mockRejectedValue(unique));
    await expect(
      service.reserve(scope, { ...base, intentId: 'i' }),
    ).rejects.toBe(unique);
  });

  it('fails INTERNAL_ERROR when the store cannot issue a capability', async () => {
    const { service, store } = world();
    store.createUploadCapability.mockResolvedValue(undefined);
    await expect(service.reserve(scope, base)).rejects.toMatchObject({
      code: 'INTERNAL.ERROR',
    });
  });
});
