const mockGate = {
  beforeFirstByte: jest.fn(),
  beforeRequest: jest.fn(),
  beforeChunk: jest.fn(),
  recordDelivered: jest.fn(),
  totalDeliveredBytes: 0,
};
jest.mock('../common/custody/file-proxy-revalidation.policy', () => ({
  FileProxyRevalidationGate: jest.fn().mockImplementation(() => mockGate),
}));
jest.mock('../common/custody/file-exposure-boundary.policy', () => ({
  validateBoundaryDeclaration: jest.fn(),
}));
jest.mock('../common/guards/parent-child.guard', () => ({
  validateParentChildAccess: jest.fn(),
}));

import { validateBoundaryDeclaration } from '../common/custody/file-exposure-boundary.policy';
import { validateParentChildAccess } from '../common/guards/parent-child.guard';
import {
  parseSingleByteRange,
  resolveCurrentFileReadAuthority,
  serveFileThroughProxy,
} from './files-proxy-stream.helper';
import { assertProxyReadAdmitted } from './file-content-proxy-admission.helper';

const T = '11111111-1111-4111-8111-111111111111';
const U = '22222222-2222-4222-8222-222222222222';
const FID = '44444444-4444-4444-8444-444444444444';
const caller = { tenantId: T, userId: U };
const validate = validateBoundaryDeclaration as jest.Mock;
const parentChild = validateParentChildAccess as jest.Mock;
const profiles = { current: jest.fn() };

const rec = (over: Record<string, unknown> = {}) => ({
  id: FID,
  path: 'k',
  file_name: 'a.pdf',
  mime_type: 'application/pdf',
  size_bytes: 3,
  organization_id: 'org',
  custody_state: 'USABLE',
  uploaded_by: null,
  entity_type: null,
  entity_id: null,
  created_at: new Date('2026-01-01T00:00:00Z'),
  ...over,
});
const mkPrisma = (roles: string[], record: unknown) =>
  ({
    user_roles: {
      findMany: jest
        .fn()
        .mockResolvedValue(
          roles.map((role) => ({ role, organization_id: 'org' })),
        ),
    },
    file_records: { findFirst: jest.fn().mockResolvedValue(record) },
  }) as any;

beforeEach(() => {
  jest.clearAllMocks();
  validate.mockReturnValue({ ok: true, declaration: { maxBytes: 2 } });
  profiles.current.mockResolvedValue({ declaration: {}, generation: 4 });
  mockGate.beforeFirstByte.mockResolvedValue({ proceed: true });
  mockGate.beforeRequest.mockResolvedValue({ proceed: true });
  mockGate.beforeChunk.mockResolvedValue({ proceed: true });
});

describe('resolveCurrentFileReadAuthority', () => {
  it('returns null without a valid proxy profile', async () => {
    validate.mockReturnValue({ ok: false });
    await expect(
      resolveCurrentFileReadAuthority(
        mkPrisma(['ADMIN'], rec()),
        caller as any,
        FID,
        profiles,
      ),
    ).resolves.toBeNull();
  });

  it('returns null when the caller has no current role', async () => {
    const p = mkPrisma([], rec());
    await expect(
      resolveCurrentFileReadAuthority(p, caller as any, FID, profiles),
    ).resolves.toBeNull();
    expect(p.file_records.findFirst).not.toHaveBeenCalled();
  });

  it('binds a learner to their own upload and scopes the read by tenant', async () => {
    const p = mkPrisma(['STUDENT'], rec({ uploaded_by: U }));
    const r = await resolveCurrentFileReadAuthority(
      p,
      caller as any,
      FID,
      profiles,
    );
    expect(r?.binding).toMatchObject({
      relationshipId: 'uploader',
      tenantId: T,
      schoolId: 'org',
      profileGeneration: 4,
    });
    expect(p.file_records.findFirst.mock.calls[0][0].where).toMatchObject({
      id: FID,
      tenant_id: T,
      deleted_at: null,
    });
  });

  it('binds a learner to a related student file and denies an unrelated one', async () => {
    const related = mkPrisma(
      ['PARENT'],
      rec({ entity_type: 'student', entity_id: 'stu' }),
    );
    parentChild.mockResolvedValueOnce(undefined);
    await expect(
      resolveCurrentFileReadAuthority(related, caller as any, FID, profiles),
    ).resolves.toMatchObject({
      binding: { relationshipId: 'student:stu' },
    });
    parentChild.mockRejectedValueOnce(new Error('no'));
    await expect(
      resolveCurrentFileReadAuthority(related, caller as any, FID, profiles),
    ).resolves.toBeNull();
  });

  it('denies a learner on a non-student file they did not upload', async () => {
    const p = mkPrisma(
      ['STUDENT'],
      rec({ entity_type: 'class', entity_id: 'c' }),
    );
    await expect(
      resolveCurrentFileReadAuthority(p, caller as any, FID, profiles),
    ).resolves.toBeNull();
    expect(parentChild).not.toHaveBeenCalled();
  });
});

describe('parseSingleByteRange suffix', () => {
  it('serves the last N bytes and refuses a zero suffix', () => {
    expect(parseSingleByteRange('bytes=-2', 10)).toEqual({ start: 8, end: 9 });
    expect(() => parseSingleByteRange('bytes=-0', 10)).toThrow();
  });
});

describe('serveFileThroughProxy', () => {
  const sink = () => ({
    status: jest.fn(),
    setHeader: jest.fn(),
    write: jest.fn().mockResolvedValue(undefined),
    end: jest.fn(),
    abort: jest.fn(),
  });

  it('fails FILE.NOT_FOUND when the object fetch fails', async () => {
    const deps = {
      prisma: mkPrisma(['ADMIN'], rec()),
      profiles,
      fetchObject: jest.fn().mockRejectedValue(new Error('x')),
    };
    await expect(
      serveFileThroughProxy(deps as any, caller as any, FID, undefined, sink()),
    ).rejects.toMatchObject({
      message: 'File not found',
    });
  });

  it('refuses a range request that the gate no longer admits', async () => {
    mockGate.beforeRequest.mockResolvedValue({ proceed: false });
    const deps = {
      prisma: mkPrisma(['ADMIN'], rec()),
      profiles,
      fetchObject: jest.fn().mockResolvedValue(Buffer.from('abc')),
    };
    const s = sink();
    await expect(
      serveFileThroughProxy(deps as any, caller as any, FID, 'bytes=0-1', s),
    ).rejects.toBeDefined();
    expect(s.status).not.toHaveBeenCalled();
  });

  it('streams in bounded chunks and ends', async () => {
    const deps = {
      prisma: mkPrisma(['ADMIN'], rec()),
      profiles,
      fetchObject: jest.fn().mockResolvedValue(Buffer.from('abc')),
    };
    const s = sink();
    const out = await serveFileThroughProxy(
      deps as any,
      caller as any,
      FID,
      undefined,
      s,
    );
    expect(out.completed).toBe(true);
    expect(s.write).toHaveBeenCalledTimes(2);
    expect(s.end).toHaveBeenCalled();
  });
});

describe('assertProxyReadAdmitted', () => {
  const req: any = { user: { tenant_id: T, sub: U } };
  it('refuses with PROFILE_UNAVAILABLE when no valid profile exists', async () => {
    profiles.current.mockResolvedValue(null);
    await expect(
      assertProxyReadAdmitted(mkPrisma(['ADMIN'], rec()), profiles, req, FID),
    ).rejects.toMatchObject({
      message: expect.stringContaining('not enabled'),
    });
  });

  it('refuses with FILE.NOT_FOUND when the caller holds no current read authority', async () => {
    await expect(
      assertProxyReadAdmitted(mkPrisma(['ADMIN'], null), profiles, req, FID),
    ).rejects.toMatchObject({
      message: 'File not found',
    });
  });

  it('admits a caller with current authority', async () => {
    await expect(
      assertProxyReadAdmitted(mkPrisma(['ADMIN'], rec()), profiles, req, FID),
    ).resolves.toBeUndefined();
  });
});
