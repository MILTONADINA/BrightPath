jest.mock('../services/ict-intent.helper', () => ({
  ictSemanticDigest: jest.fn(() => 'digest'),
  runIctIntent: jest.fn(),
}));
jest.mock('./ict-integration-changes.helper', () => ({
  ...jest.requireActual('./ict-integration-changes.helper'),
  toIctChangeResponse: jest.fn((row: { id: string }) => ({ id: row.id })),
  ictChangeAuditChanges: jest.fn(() => ({})),
}));

import { ErrorCode } from '../../common/errors/error-codes';
import { runIctIntent } from '../services/ict-intent.helper';
import { IctIntegrationChangesService } from './ict-integration-changes.service';

const scope = {
  tenantId: 't1',
  actorId: 'u1',
  capability: 'x',
  organizationIds: ['o1'],
} as never;
const row = {
  id: 'c1',
  organization_id: 'o1',
  service_id: 's1',
  state: 'proposed',
  version: 1,
  proposed_by: 'someone',
  provider_account_ref: 'acct',
  environment: 'sandbox',
};

function setup(
  over: { service?: unknown; change?: unknown; moved?: number } = {},
) {
  const tx = {
    ict_integration_changes: {
      create: jest.fn(async () => row),
      updateMany: jest.fn(async () => ({ count: over.moved ?? 1 })),
      findFirstOrThrow: jest.fn(async () => ({
        ...row,
        state: 'approved',
        version: 2,
      })),
    },
    audit_logs: { create: jest.fn() },
  };
  const prisma = {
    ict_service_records: {
      findFirst: jest.fn(async () =>
        'service' in over ? over.service : { id: 's1', organization_id: 'o1' },
      ),
    },
    ict_integration_changes: {
      findFirst: jest.fn(async () => ('change' in over ? over.change : row)),
    },
  };
  const audit = { logAwait: jest.fn() };
  return {
    svc: new IctIntegrationChangesService(prisma as never, audit as never),
    prisma,
    tx,
    audit,
  };
}
// runIctIntent double: run the effect inside our tx, or take the replay path.
const runWith = (tx: unknown, replayId?: string) =>
  (runIctIntent as jest.Mock).mockImplementation(
    async (_p, _ref, work, replay) => {
      if (replayId) return replay(replayId);
      return (await work(tx)).result;
    },
  );
const reviewDto = {
  intent_id: 'i1',
  decision: 'approve',
  version: 1,
  provider_account_ref: 'acct',
  environment: 'sandbox',
  reviewer_evidence_ref: 'ev',
} as never;
const proposeDto = {
  intent_id: 'i1',
  service_id: 's1',
  provider_account_ref: 'acct',
  environment: 'sandbox',
  configuration_ref: 'cfg',
} as never;

beforeEach(() => jest.clearAllMocks());

describe('IctIntegrationChangesService edges', () => {
  it('propose answers not-found for a service outside the actor leaf scope', async () => {
    const { svc, prisma } = setup({ service: null });
    await expect(svc.propose(scope, proposeDto)).rejects.toMatchObject({
      code: expect.any(String),
    });
    expect(prisma.ict_service_records.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ tenant_id: 't1', id: 's1' }),
      }),
    );
    expect(runIctIntent).not.toHaveBeenCalled();
  });

  it('propose records the change and its audit in the intent transaction, or replays it by id', async () => {
    const h = setup();
    runWith(h.tx);
    expect(await h.svc.propose(scope, proposeDto)).toEqual({ id: 'c1' });
    expect(h.tx.ict_integration_changes.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          tenant_id: 't1',
          organization_id: 'o1',
          state: 'proposed',
          proposed_by: 'u1',
        }),
      }),
    );
    runWith(h.tx, 'c1');
    expect(await h.svc.propose(scope, proposeDto)).toEqual({ id: 'c1' });
  });

  it('review approves with a compare-and-set on state, version and a different proposer', async () => {
    const h = setup();
    runWith(h.tx);
    expect(await h.svc.review(scope, 'c1', reviewDto)).toEqual({ id: 'c1' });
    expect(h.tx.ict_integration_changes.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          tenant_id: 't1',
          id: 'c1',
          organization_id: 'o1',
          state: 'proposed',
          version: 1,
          proposed_by: { not: 'u1' },
        }),
      }),
    );
  });

  it('review reports a state conflict when the compare-and-set loses', async () => {
    const h = setup({ moved: 0 });
    runWith(h.tx);
    await expect(h.svc.review(scope, 'c1', reviewDto)).rejects.toMatchObject({
      code: ErrorCode.ICT_VERSION_CONFLICT,
    });
  });

  it('review replay and findOne read scoped by tenant and leaf, answering not-found when absent', async () => {
    const h = setup();
    runWith(h.tx, 'c1');
    expect(await h.svc.review(scope, 'c1', reviewDto)).toEqual({ id: 'c1' });
    const gone = setup({ change: null });
    await expect(gone.svc.findOne(scope, 'c9')).rejects.toBeDefined();
    await expect(gone.svc.review(scope, 'c9', reviewDto)).rejects.toBeDefined();
    expect(gone.prisma.ict_integration_changes.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ tenant_id: 't1', id: 'c9' }),
      }),
    );
  });
});
