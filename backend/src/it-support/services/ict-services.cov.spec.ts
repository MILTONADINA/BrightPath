jest.mock('./ict-intent.helper', () => ({
  ictSemanticDigest: jest.fn(() => 'digest'),
  runIctIntent: jest.fn(),
}));
jest.mock('./ict-services.helper', () => ({
  ...jest.requireActual('./ict-services.helper'),
  requireOwnerInLeaf: jest.fn(),
  toIctServiceResponse: jest.fn((row: { id: string }) => ({ id: row.id })),
  ictServiceUpdateData: jest.fn(() => ({ name: 'n' })),
  ictServiceAuditChanges: jest.fn(() => ({})),
}));

import { ErrorCode } from '../../common/errors/error-codes';
import { runIctIntent } from './ict-intent.helper';
import { requireOwnerInLeaf } from './ict-services.helper';
import { IctServicesService } from './ict-services.service';

const scope = {
  tenantId: 't1',
  actorId: 'u1',
  capability: 'x',
  organizationIds: ['o1'],
} as never;

function setup(over: { current?: unknown; moved?: number } = {}) {
  const tx = {
    ict_service_records: {
      updateMany: jest.fn(async () => ({ count: over.moved ?? 1 })),
      findFirstOrThrow: jest.fn(async () => ({ id: 's1', version: 2 })),
    },
  };
  const prisma = {
    ict_service_records: {
      findFirst: jest.fn(async () =>
        'current' in over ? over.current : { id: 's1', organization_id: 'o1' },
      ),
    },
  };
  return {
    svc: new IctServicesService(
      prisma as never,
      { logAwait: jest.fn() } as never,
    ),
    prisma,
    tx,
  };
}
const runWith = (tx: unknown, replayId?: string) =>
  (runIctIntent as jest.Mock).mockImplementation(
    async (_p, _r, work, replay) =>
      replayId ? replay(replayId) : (await work(tx)).result,
  );
const dto = {
  intent_id: 'i1',
  version: 1,
  owner_id: 'owner1',
  name: 'n',
} as never;

beforeEach(() => jest.clearAllMocks());

describe('IctServicesService.update edges', () => {
  it('verifies the owner belongs to the record leaf before updating with a version compare-and-set', async () => {
    const h = setup();
    runWith(h.tx);
    expect(await h.svc.update(scope, 's1', dto)).toEqual({ id: 's1' });
    expect(requireOwnerInLeaf).toHaveBeenCalledWith(h.tx, 't1', 'o1', 'owner1');
    expect(h.tx.ict_service_records.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          tenant_id: 't1',
          id: 's1',
          organization_id: 'o1',
          version: 1,
        }),
      }),
    );
  });

  it('reports a version conflict when the compare-and-set loses', async () => {
    const h = setup({ moved: 0 });
    runWith(h.tx);
    await expect(h.svc.update(scope, 's1', dto)).rejects.toMatchObject({
      code: ErrorCode.ICT_VERSION_CONFLICT,
    });
  });

  it('replays by id through a scoped read, and answers not-found when the record is out of scope', async () => {
    const h = setup({ current: { id: 's1', organization_id: 'o1' } });
    runWith(h.tx, 's1');
    expect(await h.svc.update(scope, 's1', dto)).toEqual({ id: 's1' });
    const gone = setup({ current: null });
    await expect(gone.svc.findOne(scope, 's9')).rejects.toMatchObject({
      code: expect.any(String),
    });
    await expect(gone.svc.update(scope, 's9', dto)).rejects.toBeDefined();
    expect(gone.prisma.ict_service_records.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ tenant_id: 't1', id: 's9' }),
      }),
    );
  });
});
