import { Prisma } from '@prisma/client';
import { FacilityWorkOrdersService } from './facility-work-orders.service';
import * as wo from './facility-work-orders.helper';
import * as ops from './security-operations.helper';

jest.mock('./facility-work-orders.helper', () => ({
  ...jest.requireActual('./facility-work-orders.helper'),
  appendWorkOrderEvent: jest.fn(),
  findWorkOrder: jest.fn(),
  priorWorkOrderEvent: jest.fn(),
  requireWorkOrder: jest.fn(),
  workOrderTypeEvidence: jest.fn().mockResolvedValue({ version: 1, kinds: [] }),
  workOrderView: jest.fn(async (_p: unknown, _a: unknown, row: unknown) => ({ view: row })),
}));
jest.mock('./security-operations.helper', () => ({
  ...jest.requireActual('./security-operations.helper'),
  auditSecurityOperation: jest.fn(),
  principalInSchool: jest.fn().mockResolvedValue(true),
}));

const actor = { tenantId: 't1', schoolId: 'o1', userId: 'u1' } as never;
const dup = () => new Prisma.PrismaClientKnownRequestError('dup', { code: 'P2002', clientVersion: 'x' });
const createDto = { id: '11111111-1111-4111-8111-111111111111', type_code: 'plumbing', title: 'Leak', description: 'd' } as never;
const assignDto = { assignee_id: 'a1', intent_id: 'i1' } as never;

function build() {
  const prisma = { $transaction: jest.fn(), facility_work_orders: { updateMany: jest.fn() } };
  return { prisma, service: new FacilityWorkOrdersService(prisma as never) };
}

describe('FacilityWorkOrdersService races and replays', () => {
  beforeEach(() => jest.clearAllMocks());

  it('create: a concurrent create by the same intent returns the winner', async () => {
    const { prisma, service } = build();
    (wo.findWorkOrder as jest.Mock).mockResolvedValue(null);
    prisma.$transaction.mockRejectedValue(dup());
    const winner = { id: 'w1', create_digest: ops.securityIntentDigest('facility.workorder.create', actor, createDto) };
    (wo.requireWorkOrder as jest.Mock).mockResolvedValue(winner);
    await expect(service.create(actor, createDto)).resolves.toEqual({ view: winner });
    expect(wo.requireWorkOrder).toHaveBeenCalledWith(prisma, actor, (createDto as { id: string }).id);
  });

  it('create: a concurrent create with a different body is a conflict, other errors propagate', async () => {
    const { prisma, service } = build();
    (wo.findWorkOrder as jest.Mock).mockResolvedValue(null);
    prisma.$transaction.mockRejectedValue(dup());
    (wo.requireWorkOrder as jest.Mock).mockResolvedValue({ id: 'w1', create_digest: 'different' });
    await expect(service.create(actor, createDto)).rejects.toBeDefined();
    const err = new Error('db');
    prisma.$transaction.mockRejectedValue(err);
    await expect(service.create(actor, createDto)).rejects.toBe(err);
  });

  it('assign: a replayed intent returns the current order without mutating', async () => {
    const { prisma, service } = build();
    (wo.requireWorkOrder as jest.Mock).mockResolvedValue({ id: 'w1', status: 'assigned' });
    (wo.priorWorkOrderEvent as jest.Mock).mockResolvedValue(true);
    await expect(service.assign(actor, 'w1', assignDto)).resolves.toEqual({ view: { id: 'w1', status: 'assigned' } });
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('assign: a lost compare-and-set with a recorded event is treated as replay; without one it rethrows', async () => {
    const { prisma, service } = build();
    (wo.requireWorkOrder as jest.Mock).mockResolvedValue({ id: 'w1', status: 'open' });
    (wo.priorWorkOrderEvent as jest.Mock).mockResolvedValueOnce(false).mockResolvedValueOnce(true);
    prisma.$transaction.mockRejectedValue(dup());
    await expect(service.assign(actor, 'w1', assignDto)).resolves.toEqual({ view: { id: 'w1', status: 'open' } });
    (wo.priorWorkOrderEvent as jest.Mock).mockReset().mockResolvedValue(false);
    const err = dup();
    prisma.$transaction.mockRejectedValue(err);
    await expect(service.assign(actor, 'w1', assignDto)).rejects.toBe(err);
  });

  it('assign: a stale status aborts the transaction before the event or audit', async () => {
    const { prisma, service } = build();
    (wo.requireWorkOrder as jest.Mock).mockResolvedValue({ id: 'w1', status: 'open' });
    (wo.priorWorkOrderEvent as jest.Mock).mockResolvedValue(false);
    const tx = { facility_work_orders: { updateMany: jest.fn().mockResolvedValue({ count: 0 }) } };
    prisma.$transaction.mockImplementation((fn: (t: unknown) => unknown) => fn(tx));
    await expect(service.assign(actor, 'w1', assignDto)).rejects.toBeDefined();
    expect(tx.facility_work_orders.updateMany.mock.calls[0][0].where).toEqual({ id: 'w1', tenant_id: 't1', organization_id: 'o1', status: 'open' });
    expect(wo.appendWorkOrderEvent).not.toHaveBeenCalled();
    expect(ops.auditSecurityOperation).not.toHaveBeenCalled();
  });
});
