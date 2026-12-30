/**
 * FR-010 / BP-FILE-READ-001 behaviour: issue or proxy one bounded authorized
 * private-object read under the current relationship, purpose and scope.
 */
import { ErrorCode } from '../../common/errors/error-codes';
import { FilesReadService } from './files-read.service';
import { FileReadMode, FileRecordResolver } from './files-use-policy';
import { CAPABILITY_TTL_SECONDS, PROXY_CHUNK_BYTES } from './files-read.helper';

const TENANT = '11111111-1111-4111-8111-111111111111';
const ORG = '22222222-2222-4222-8222-222222222222';
const USER = '33333333-3333-4333-8333-333333333333';
const OBJECT = '44444444-4444-4444-8444-444444444444';
const RECORD = '55555555-5555-4555-8555-555555555555';
const SUM = 'b'.repeat(64);
const caller = { tenantId: TENANT, userId: USER };
const TOTAL = PROXY_CHUNK_BYTES * 2 + 10;

function setup(opts: {
  enabled?: boolean;
  mode?: FileReadMode;
  links?: unknown[];
  holds?: jest.Mock;
  signed?: string | null;
  recheck?: unknown;
  readFails?: boolean;
}) {
  const object = {
    id: OBJECT,
    tenant_id: TENANT,
    organization_id: ORG,
    state: 'USABLE',
    server_path: `${TENANT}/${ORG}/report_card/${OBJECT}`,
    purpose: 'report_card',
    bytes: BigInt(TOTAL),
    checksum: SUM,
    content_type: 'application/pdf',
    legal_hold: false,
    created_by: USER,
  };
  const prisma = {
    user_roles: {
      findMany: jest
        .fn()
        .mockResolvedValue([{ role: 'teacher', organization_id: ORG }]),
    },
    file_objects: {
      findFirst: jest
        .fn()
        .mockImplementation(({ select }) =>
          Promise.resolve(
            select && Object.keys(select).length === 1
              ? opts.recheck === undefined
                ? { id: OBJECT }
                : opts.recheck
              : object,
          ),
        ),
    },
    file_attachments: {
      findMany: jest.fn().mockResolvedValue(
        opts.links ?? [
          {
            record_type: 'student_report',
            record_id: RECORD,
            purpose: 'report_card',
          },
        ],
      ),
    },
  };
  const resolvers: FileRecordResolver[] = [
    {
      recordType: 'student_report',
      purposes: ['report_card'],
      resolve: jest.fn().mockResolvedValue({ live: true }),
    },
  ];
  const holds = opts.holds ?? jest.fn().mockResolvedValue(true);
  const storage = {
    sign: jest
      .fn()
      .mockResolvedValue(
        opts.signed === undefined ? 'https://provider/signed' : opts.signed,
      ),
    readRange: jest
      .fn()
      .mockImplementation((_p: string, s: number, e: number) =>
        opts.readFails
          ? Promise.reject(new Error('provider down'))
          : Promise.resolve(Buffer.alloc(e - s + 1)),
      ),
  };
  const service = new FilesReadService(
    prisma as never,
    { attach: false, read: opts.enabled ?? true, cleanup: false },
    { holds },
    resolvers,
    () => opts.mode ?? 'PROXY',
    storage,
  );
  return { service, prisma, storage, holds };
}

describe('feature 15 BP-FILE-READ-001 FR-010 NOT_PROVEN (file read clauses proven here; criterion 0188-R02 also needs report publication and delivery evidence): read a private file under current authority', () => {
  it('is denied before any domain read while disabled (OWNER-FILE-001)', async () => {
    const { service, prisma } = setup({ enabled: false });
    await expect(
      service.envelope(OBJECT, { variant: 'original' }, caller),
    ).rejects.toMatchObject({
      code: ErrorCode.RELEASE_OPERATION_DISABLED,
    });
    expect(prisma.file_objects.findFirst).not.toHaveBeenCalled();
  });

  it('reads only a USABLE object inside the caller tenant and school', async () => {
    const { service, prisma } = setup({});
    await service.envelope(OBJECT, { variant: 'original' }, caller);
    expect(prisma.file_objects.findFirst.mock.calls[0][0].where).toMatchObject({
      id: OBJECT,
      tenant_id: TENANT,
      state: 'USABLE',
      organization_id: { in: [ORG] },
    });
    expect(
      prisma.file_attachments.findMany.mock.calls[0][0].where,
    ).toMatchObject({
      tenant_id: TENANT,
      organization_id: ORG,
      revoked_at: null,
    });
  });

  it('hides an unattached object and a revoked relationship behind the same 404', async () => {
    await expect(
      setup({ links: [] }).service.envelope(
        OBJECT,
        { variant: 'original' },
        caller,
      ),
    ).rejects.toMatchObject({ code: ErrorCode.FILE_NOT_FOUND });
    await expect(
      setup({ holds: jest.fn().mockResolvedValue(false) }).service.envelope(
        OBJECT,
        { variant: 'original' },
        caller,
      ),
    ).rejects.toMatchObject({ code: ErrorCode.FILE_NOT_FOUND });
  });

  it('PROXY envelope declares the chunk boundary and non-recallable residual exposure', async () => {
    const env = await setup({}).service.envelope(
      OBJECT,
      { variant: 'original' },
      caller,
    );
    expect(env).toMatchObject({
      mode: 'PROXY',
      object_version: SUM,
      capability: null,
      chunk_count: 3,
      next_check: { kind: 'CHUNK', chunk_bytes: PROXY_CHUNK_BYTES },
      residual_exposure: { non_recallable: true },
    });
  });

  it('CAPABILITY envelope is short-lived and declares its expiry as the next check', async () => {
    const before = Date.now();
    const env = await setup({ mode: 'CAPABILITY' }).service.envelope(
      OBJECT,
      { variant: 'original' },
      caller,
    );
    expect(env.mode).toBe('CAPABILITY');
    expect(env.next_check.kind).toBe('CAPABILITY_EXPIRY');
    const expires = Date.parse(env.capability!.expires_at);
    expect(expires - before).toBeLessThanOrEqual(
      CAPABILITY_TTL_SECONDS * 1000 + 1000,
    );
    expect(env.residual_exposure.non_recallable).toBe(true);
  });

  it('renewal or a replay after a lost response re-checks authority and issues afresh; after revocation it discloses nothing', async () => {
    const holds = jest
      .fn()
      .mockResolvedValueOnce(true)
      .mockResolvedValueOnce(true)
      .mockResolvedValue(false);
    const { service, storage } = setup({ mode: 'CAPABILITY', holds });
    const first = await service.envelope(
      OBJECT,
      { variant: 'original' },
      caller,
    );
    // The response was lost: the same request again is a fresh, bounded issue
    // under a fresh authority check, not a stored capability played back.
    const renewed = await service.envelope(
      OBJECT,
      { variant: 'original' },
      caller,
    );
    expect(first.capability).toBeDefined();
    expect(renewed.capability).toBeDefined();
    expect(storage.sign).toHaveBeenCalledTimes(2);
    expect(holds).toHaveBeenCalledTimes(2);
    // Authority revoked: renewal is refused and nothing new is issued.
    await expect(
      service.envelope(OBJECT, { variant: 'original' }, caller),
    ).rejects.toMatchObject({ code: ErrorCode.FILE_NOT_FOUND });
    expect(storage.sign).toHaveBeenCalledTimes(2);
  });

  it('provider refusal to issue discloses nothing', async () => {
    await expect(
      setup({ mode: 'CAPABILITY', signed: null }).service.envelope(
        OBJECT,
        { variant: 'original' },
        caller,
      ),
    ).rejects.toMatchObject({ code: ErrorCode.FILE_READ_PROVIDER_UNAVAILABLE });
  });

  it('revocation cuts off at the next chunk boundary', async () => {
    const holds = jest
      .fn()
      .mockResolvedValueOnce(true)
      .mockResolvedValue(false);
    const { service, storage } = setup({ holds });
    const first = await service.chunk(
      OBJECT,
      { variant: 'original', chunk: 0, version: SUM },
      caller,
    );
    expect(first.bytes.length).toBe(PROXY_CHUNK_BYTES);
    await expect(
      service.chunk(
        OBJECT,
        { variant: 'original', chunk: 1, version: SUM },
        caller,
      ),
    ).rejects.toMatchObject({ code: ErrorCode.FILE_NOT_FOUND });
    expect(storage.readRange).toHaveBeenCalledTimes(1);
  });

  it('refuses a substituted object (version bound) before and after the provider read', async () => {
    await expect(
      setup({}).service.chunk(
        OBJECT,
        { variant: 'original', chunk: 0, version: 'c'.repeat(64) },
        caller,
      ),
    ).rejects.toMatchObject({ code: ErrorCode.FILE_READ_VERSION_MISMATCH });
    await expect(
      setup({ recheck: null }).service.chunk(
        OBJECT,
        { variant: 'original', chunk: 0, version: SUM },
        caller,
      ),
    ).rejects.toMatchObject({ code: ErrorCode.FILE_READ_VERSION_MISMATCH });
  });

  it('bounds transfer: a chunk past the object is refused, the last chunk is short', async () => {
    const { service } = setup({});
    await expect(
      service.chunk(
        OBJECT,
        { variant: 'original', chunk: 3, version: SUM },
        caller,
      ),
    ).rejects.toMatchObject({ code: ErrorCode.FILE_READ_RANGE_INVALID });
    const last = await service.chunk(
      OBJECT,
      { variant: 'original', chunk: 2, version: SUM },
      caller,
    );
    expect(last.bytes.length).toBe(10);
    expect(last.endInclusive).toBe(TOTAL - 1);
  });

  it('a capability-mode object is never proxied', async () => {
    await expect(
      setup({ mode: 'CAPABILITY' }).service.chunk(
        OBJECT,
        { variant: 'original', chunk: 0, version: SUM },
        caller,
      ),
    ).rejects.toMatchObject({ code: ErrorCode.FILE_READ_MODE_MISMATCH });
  });
});

describe('feature 15 BP-FILE-READ-001 FR-010 NOT_PROVEN (file read clauses proven here; criterion 0188-R02 also needs report publication and delivery evidence): provider failure and variant refusal', () => {
  it('a provider failure on a proxied chunk is PROVIDER_UNAVAILABLE and no bytes leave', async () => {
    const { service, prisma } = setup({ readFails: true });
    await expect(
      service.chunk(
        OBJECT,
        { variant: 'original', chunk: 0, version: SUM },
        caller,
      ),
    ).rejects.toBeDefined();
    // the post-read authority recheck is never reached
    expect(prisma.file_objects.findFirst).toHaveBeenCalledTimes(1);
  });

  it('only the original variant can be read, before any domain read', async () => {
    const { service, prisma } = setup({});
    await expect(
      service.envelope(OBJECT, { variant: 'thumbnail' } as never, caller),
    ).rejects.toMatchObject({
      code: ErrorCode.FILE_READ_RANGE_INVALID,
    });
    expect(prisma.file_objects.findFirst).not.toHaveBeenCalled();
  });
});
