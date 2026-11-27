import { Prisma } from '@prisma/client';
import { ErrorCode } from '../common/errors/error-codes';
import { RightsCaseExportService } from './rights-case-export.service';
import * as h from './rights-case-export-helper';

jest.mock('./rights-case-export-helper', () => ({
  ...jest.requireActual('./rights-case-export-helper'),
  loadExportableCase: jest.fn(),
  assertExportable: jest.fn(() => 'subject'),
  findAccessExport: jest.fn(),
  writeAccessExport: jest.fn(),
  exportManifest: jest.fn((r: { id: string }) => ({ manifest: r.id })),
  applyWithholdings: jest.fn((r: unknown) => r),
  copyStatesFromWorkItems: jest.fn(() => []),
  canonicalExportBytes: jest.fn(() => Buffer.from('x')),
  boundRequesterRef: jest.fn(() => 'req'),
  newCapabilityToken: jest.fn(() => ({ token: 'tok', digest: 'dig' })),
}));
jest.mock('./rights-fulfilment.helper', () => ({
  buildAccessExport: jest.fn(() => ({ id: 'e', digest: 'd' })),
}));

const actor = { tenantId: 't', userId: 'u' } as never;
const unique = () =>
  new Prisma.PrismaClientKnownRequestError('dup', {
    code: 'P2002',
    clientVersion: 'x',
  });

function mk() {
  const prisma: Record<string, any> = {
    rights_work_items: { findMany: jest.fn().mockResolvedValue([]) },
    rights_export_capabilities: { updateMany: jest.fn(), create: jest.fn() },
    audit_logs: { create: jest.fn() },
  };
  prisma.$transaction = jest.fn((fn: (t: unknown) => unknown) => fn(prisma));
  const inventory = { collect: jest.fn().mockResolvedValue([]) };
  const artifacts = { put: jest.fn().mockResolvedValue('ref') };
  const policy = { lifetimeMs: jest.fn().mockReturnValue(1000) };
  return {
    prisma,
    inventory,
    artifacts,
    policy,
    svc: new RightsCaseExportService(
      prisma as never,
      inventory as never,
      artifacts as never,
      policy as never,
    ),
  };
}

beforeEach(() => {
  jest.clearAllMocks();
  (h.loadExportableCase as jest.Mock).mockResolvedValue({
    organization_id: 'o',
  });
  (h.findAccessExport as jest.Mock).mockResolvedValue(null);
});

describe('prepare unique race', () => {
  const dto = { intent_id: 'i', appeal_path: 'p' } as never;

  it('returns the manifest the winner stored', async () => {
    const m = mk();
    (h.writeAccessExport as jest.Mock).mockRejectedValue(unique());
    (h.findAccessExport as jest.Mock)
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({ id: 'prior' });
    expect(await m.svc.prepare(actor, 'case', dto)).toEqual({
      manifest: 'prior',
    });
    expect(m.inventory.collect).toHaveBeenCalledWith(
      expect.objectContaining({
        tenantId: 't',
        organizationId: 'o',
        caseId: 'case',
      }),
    );
  });

  it('rethrows when no winner exists or the error is not a unique violation', async () => {
    const m = mk();
    const err = unique();
    (h.writeAccessExport as jest.Mock).mockRejectedValue(err);
    await expect(m.svc.prepare(actor, 'case', dto)).rejects.toBe(err);
    const boom = new Error('boom');
    (h.writeAccessExport as jest.Mock).mockRejectedValue(boom);
    await expect(m.svc.prepare(actor, 'case', dto)).rejects.toBe(boom);
  });
});

describe('issue replay', () => {
  it('maps a unique violation to a replayed-issue refusal', async () => {
    const m = mk();
    (h.findAccessExport as jest.Mock).mockResolvedValue({
      id: 'e',
      digest: 'd',
      artifact_ref: 'ref',
    });
    m.prisma.rights_export_capabilities.create.mockRejectedValue(unique());
    await expect(
      m.svc.issue(actor, 'case', {
        requester_ref: 'req',
        intent_id: 'i',
      } as never),
    ).rejects.toMatchObject({
      response: { code: ErrorCode.RIGHTS_EXPORT_ISSUE_REPLAYED },
    });
    const boom = new Error('boom');
    m.prisma.rights_export_capabilities.create.mockRejectedValue(boom);
    await expect(
      m.svc.issue(actor, 'case', {
        requester_ref: 'req',
        intent_id: 'i',
      } as never),
    ).rejects.toBe(boom);
    expect(
      m.prisma.rights_export_capabilities.updateMany.mock.calls[0][0].where,
    ).toMatchObject({ tenant_id: 't', case_id: 'case', consumed_at: null });
  });
});
