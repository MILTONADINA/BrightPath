import { Prisma } from '@prisma/client';
import { SecurityIncidentActorsService } from './security-incident-actors.service';
import * as ops from './security-operations.helper';
import * as ev from './security-incident-evidence.helper';

jest.mock('./security-incident-evidence.helper', () => ({
  ...jest.requireActual('./security-incident-evidence.helper'),
  findIncidentInSchool: jest.fn().mockResolvedValue({ id: 'inc1' }),
}));
jest.mock('./security-operations.helper', () => ({
  ...jest.requireActual('./security-operations.helper'),
  auditSecurityOperation: jest.fn(),
  principalInSchool: jest.fn().mockResolvedValue(true),
}));

const actor = { tenantId: 't1', schoolId: 'o1', userId: 'u1' } as never;
const row = (over: object = {}) => ({
  id: 'a1',
  incident_id: 'inc1',
  principal_id: 'p1',
  role: 'responder',
  effective_from: new Date('2026-01-01'),
  effective_to: null,
  intent_id: 'i1',
  request_digest: 'd',
  end_intent_id: null,
  end_request_digest: null,
  ...over,
});
const dup = () =>
  new Prisma.PrismaClientKnownRequestError('dup', {
    code: 'P2002',
    clientVersion: 'x',
  });
const dto = (over: object = {}) =>
  ({
    principal_id: 'p1',
    role: 'responder',
    action: 'add',
    intent_id: 'i1',
    ...over,
  }) as never;
const scope = { tenant_id: 't1', organization_id: 'o1' };

function build(findFirst: jest.Mock) {
  const prisma = {
    security_incident_actors: { findFirst },
    $transaction: jest.fn(),
  };
  return {
    prisma,
    service: new SecurityIncidentActorsService(prisma as never),
  };
}

describe('SecurityIncidentActorsService.change edge cases', () => {
  beforeEach(() => jest.clearAllMocks());

  it('refuses a principal outside the school without touching actor rows', async () => {
    (ops.principalInSchool as jest.Mock).mockResolvedValueOnce(false);
    const { prisma, service } = build(jest.fn());
    await expect(service.change(actor, 'inc1', dto())).rejects.toBeDefined();
    expect(prisma.security_incident_actors.findFirst).not.toHaveBeenCalled();
    expect(ev.findIncidentInSchool).toHaveBeenCalledWith(prisma, actor, 'inc1');
  });

  it('replays an add by its own intent and treats a different operation digest as a conflict', async () => {
    const digest = ops.securityIntentDigest(
      'security.incident.actor_change',
      actor,
      { incidentId: 'inc1', ...(dto() as object) },
    );
    const ok = build(
      jest.fn().mockResolvedValue(row({ request_digest: digest })),
    );
    await expect(
      ok.service.change(actor, 'inc1', dto()),
    ).resolves.toMatchObject({ id: 'a1', principal_id: 'p1' });
    expect(
      ok.prisma.security_incident_actors.findFirst.mock.calls[0][0].where,
    ).toEqual({
      ...scope,
      OR: [{ intent_id: 'i1' }, { end_intent_id: 'i1' }],
    });
    const other = build(
      jest
        .fn()
        .mockResolvedValue(
          row({ end_intent_id: 'i1', end_request_digest: null }),
        ),
    );
    await expect(
      other.service.change(actor, 'inc1', dto()),
    ).rejects.toBeDefined();
  });

  it('adding an already active actor returns it unchanged', async () => {
    const find = jest
      .fn()
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(row());
    const { prisma, service } = build(find);
    await expect(service.change(actor, 'inc1', dto())).resolves.toMatchObject({
      id: 'a1',
    });
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('a concurrent add retries through change and returns the winner', async () => {
    const find = jest
      .fn()
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(row()); // retry: replay by intent
    const { prisma, service } = build(find);
    prisma.$transaction.mockRejectedValue(dup());
    const digest = ops.securityIntentDigest(
      'security.incident.actor_change',
      actor,
      { incidentId: 'inc1', ...(dto() as object) },
    );
    find.mockResolvedValueOnce(row({ request_digest: digest }));
    find
      .mockReset()
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(row({ request_digest: digest }));
    await expect(service.change(actor, 'inc1', dto())).resolves.toMatchObject({
      id: 'a1',
    });
    expect(prisma.$transaction).toHaveBeenCalledTimes(1);
  });

  it('a non-unique add failure propagates', async () => {
    const find = jest.fn().mockResolvedValue(null);
    const { prisma, service } = build(find);
    const err = new Error('db');
    prisma.$transaction.mockRejectedValue(err);
    await expect(service.change(actor, 'inc1', dto())).rejects.toBe(err);
  });

  it('ending an actor that is not active is not found', async () => {
    const find = jest.fn().mockResolvedValue(null);
    const { prisma, service } = build(find);
    await expect(
      service.change(actor, 'inc1', dto({ action: 'end' })),
    ).rejects.toBeDefined();
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('ending an active actor closes it and audits only when the row was claimed', async () => {
    const find = jest
      .fn()
      .mockResolvedValue(null)
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(row());
    const { prisma, service } = build(find);
    const tx = {
      security_incident_actors: {
        updateMany: jest.fn().mockResolvedValue({ count: 0 }),
        findFirst: jest
          .fn()
          .mockResolvedValue(row({ effective_to: new Date('2026-02-01') })),
      },
    };
    prisma.$transaction.mockImplementation((fn: (t: unknown) => unknown) =>
      fn(tx),
    );
    const out = await service.change(
      actor,
      'inc1',
      dto({ action: 'end', intent_id: 'i2' }),
    );
    expect(out.effective_to).toEqual(new Date('2026-02-01'));
    expect(
      tx.security_incident_actors.updateMany.mock.calls[0][0].where,
    ).toEqual({ ...scope, id: 'a1', effective_to: null });
    expect(ops.auditSecurityOperation).not.toHaveBeenCalled();
    tx.security_incident_actors.updateMany.mockResolvedValue({ count: 1 });
    find.mockReset().mockResolvedValueOnce(null).mockResolvedValueOnce(row());
    await service.change(
      actor,
      'inc1',
      dto({ action: 'end', intent_id: 'i3' }),
    );
    expect(ops.auditSecurityOperation).toHaveBeenCalledWith(
      tx,
      actor,
      expect.objectContaining({ action: 'security.incident.actor_ended' }),
    );
  });

  it('ending an actor whose row vanished is not found', async () => {
    const find = jest
      .fn()
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(row());
    const { prisma, service } = build(find);
    const tx = {
      security_incident_actors: {
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
        findFirst: jest.fn().mockResolvedValue(null),
      },
    };
    prisma.$transaction.mockImplementation((fn: (t: unknown) => unknown) =>
      fn(tx),
    );
    await expect(
      service.change(actor, 'inc1', dto({ action: 'end', intent_id: 'i4' })),
    ).rejects.toBeDefined();
  });
});
