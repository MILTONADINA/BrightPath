import { Prisma } from '@prisma/client';
import { SupportHandoffsService } from './support-handoffs.service';
import * as wh from './support-handoffs-write.helper';
import * as audit from './support-handoffs-audit.helper';

jest.mock('./support-handoffs-write.helper', () => ({
  ...jest.requireActual('./support-handoffs-write.helper'),
  insertSupportHandoff: jest.fn(),
  replayOrRefuse: jest.fn((row: unknown) => row),
  reconcileSupportHandoff: jest.fn(),
}));
jest.mock('./support-handoffs-audit.helper', () => ({
  ...jest.requireActual('./support-handoffs-audit.helper'),
  auditSupportHandoffRefusal: jest.fn(),
}));
jest.mock('./support-handoffs-view.helper', () => ({
  ...jest.requireActual('./support-handoffs-view.helper'),
  toSupportHandoffDto: jest.fn((row: { id: string }) => ({ dto: row.id })),
}));

const actor = { tenantId: 't1', userId: 'u1' } as never;
const dto = { organization_id: 'o1', intent_id: 'i1' } as never;
const dup = () =>
  new Prisma.PrismaClientKnownRequestError('dup', {
    code: 'P2002',
    clientVersion: 'x',
  });

function build(granted: string | null = 'o1') {
  const prisma = {
    organizations: { findFirst: jest.fn().mockResolvedValue({ id: 'o1' }) },
    support_handoffs: {
      findFirst: jest.fn().mockResolvedValue(null),
      findMany: jest.fn().mockResolvedValue([]),
    },
    $transaction: jest.fn(),
  };
  const grants = {
    grantedOrganizationId: jest.fn().mockResolvedValue(granted),
  };
  return {
    prisma,
    grants,
    service: new SupportHandoffsService(prisma as never, grants as never),
  };
}

describe('SupportHandoffsService', () => {
  beforeEach(() => jest.clearAllMocks());

  it('create: a duplicate intent returns the existing handoff', async () => {
    const { prisma, service } = build();
    prisma.support_handoffs.findFirst.mockResolvedValue({ id: 'h1' });
    await expect(service.create(actor, dto)).resolves.toEqual({ dto: 'h1' });
    expect(prisma.support_handoffs.findFirst.mock.calls[0][0].where).toEqual({
      tenant_id: 't1',
      organization_id: 'o1',
      intent_id: 'i1',
    });
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('create: a lost race returns the winner, or a conflict when the intent lives in another leaf', async () => {
    const { prisma, service } = build();
    prisma.$transaction.mockRejectedValue(dup());
    prisma.support_handoffs.findFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({ id: 'h2' });
    await expect(service.create(actor, dto)).resolves.toEqual({ dto: 'h2' });
    prisma.support_handoffs.findFirst.mockReset().mockResolvedValue(null);
    await expect(service.create(actor, dto)).rejects.toBeDefined();
    const err = new Error('db');
    prisma.$transaction.mockRejectedValue(err);
    await expect(service.create(actor, dto)).rejects.toBe(err);
  });

  it('list: refuses unverified actors and other leaves, auditing each refusal', async () => {
    await expect(
      build(null).service.list(actor, { organization_id: 'o1' } as never),
    ).rejects.toBeDefined();
    expect(audit.auditSupportHandoffRefusal).toHaveBeenLastCalledWith(
      expect.anything(),
      actor,
      'read',
      'actor_not_verified',
    );
    await expect(
      build('o2').service.list(actor, { organization_id: 'o1' } as never),
    ).rejects.toBeDefined();
    expect(audit.auditSupportHandoffRefusal).toHaveBeenLastCalledWith(
      expect.anything(),
      actor,
      'read',
      'cross_scope',
    );
  });

  it('list: pages by id within the granted leaf and reports the cursor', async () => {
    const { prisma, service } = build();
    prisma.support_handoffs.findMany.mockResolvedValue([
      { id: 'a' },
      { id: 'b' },
      { id: 'c' },
    ]);
    const out = await service.list(actor, {
      organization_id: 'o1',
      limit: 2,
      state: 'open',
      after: 'z',
    } as never);
    expect(out.data).toHaveLength(2);
    expect(out.meta).toEqual({
      limit: 2,
      has_more: true,
      next_cursor: 'b',
      complete: false,
    });
    const args = prisma.support_handoffs.findMany.mock.calls[0][0];
    expect(args.where).toEqual({
      tenant_id: 't1',
      organization_id: 'o1',
      state: 'open',
      id: { gt: 'z' },
    });
    expect(args.take).toBe(3);
    prisma.support_handoffs.findMany.mockResolvedValue([]);
    expect(
      (await service.list(actor, { organization_id: 'o1' } as never)).meta,
    ).toEqual({
      limit: 25,
      has_more: false,
      next_cursor: null,
      complete: true,
    });
  });

  it('reconcile: needs the reconcile grant, then reconciles inside the granted leaf', async () => {
    await expect(
      build(null).service.reconcile(actor, 'h1', {} as never),
    ).rejects.toBeDefined();
    expect(audit.auditSupportHandoffRefusal).toHaveBeenLastCalledWith(
      expect.anything(),
      actor,
      'reconcile',
      'actor_not_verified',
    );
    const { prisma, grants, service } = build();
    prisma.$transaction.mockImplementation((fn: (t: unknown) => unknown) =>
      fn('tx'),
    );
    (wh.reconcileSupportHandoff as jest.Mock).mockResolvedValue({ id: 'h1' });
    await expect(
      service.reconcile(actor, 'h1', { x: 1 } as never),
    ).resolves.toEqual({ dto: 'h1' });
    expect(grants.grantedOrganizationId).toHaveBeenCalledWith(
      't1',
      'u1',
      'support.handoff.reconcile',
    );
    expect(wh.reconcileSupportHandoff).toHaveBeenCalledWith(
      'tx',
      actor,
      'o1',
      'h1',
      { x: 1 },
    );
  });
});
