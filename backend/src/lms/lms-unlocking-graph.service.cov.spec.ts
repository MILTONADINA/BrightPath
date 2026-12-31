import { Prisma } from '@prisma/client';
import { DomainException } from '../common/errors/domain.exception';
import { LmsUnlockingGraphService } from './lms-unlocking-graph.service';
import { lmsRequestDigest } from './lms-discussion-unlocking.helper';

const actor = {
  tenantId: 't1',
  actorId: 'u1',
  organizationIds: ['o1'],
} as never;
const A = 'a',
  B = 'b',
  C = 'c';
const dto = (over: Record<string, unknown> = {}) =>
  ({
    organization_id: 'o1',
    base_version: 2,
    intent_id: 'in-1',
    edges: [{ module_id: B, requires_module_id: A }],
    ...over,
  }) as never;

function setup() {
  const tx = {
    // The school lock and the database clock that stamps a saved version.
    $executeRaw: jest.fn().mockResolvedValue(1),
    $queryRaw: jest.fn().mockResolvedValue([{ now: new Date() }]),
    lms_prerequisite_graph_versions: {
      findFirst: jest.fn(),
      create: jest.fn(),
    },
    courses: { findFirst: jest.fn().mockResolvedValue({ id: 'c1' }) },
    course_units: { count: jest.fn().mockResolvedValue(2) },
  };
  const svc = new LmsUnlockingGraphService({
    $transaction: (fn: (t: typeof tx) => unknown) => fn(tx),
  } as never);
  return { svc, tx };
}
const g = (tx: ReturnType<typeof setup>['tx']) =>
  tx.lms_prerequisite_graph_versions;

describe('LmsUnlockingGraphService.saveGraph', () => {
  it('replays an identical prior intent and refuses a differing one', async () => {
    const { svc, tx } = setup();
    const digest = lmsRequestDigest('graph', {
      courseId: 'c1',
      org: 'o1',
      base: 2,
      edges: [{ module_id: B, requires_module_id: A }],
    });
    g(tx).findFirst.mockResolvedValueOnce({
      version: 3,
      course_id: 'c1',
      request_digest: digest,
    });
    await expect(svc.saveGraph(actor, 'c1', dto())).resolves.toEqual({
      graph_version: 3,
      course_id: 'c1',
    });
    expect(g(tx).create).not.toHaveBeenCalled();
    g(tx).findFirst.mockResolvedValueOnce({
      version: 3,
      course_id: 'c1',
      request_digest: 'other',
    });
    await expect(svc.saveGraph(actor, 'c1', dto())).rejects.toMatchObject({
      code: expect.stringContaining('INTENT'),
    });
  });

  it('names the offending edge when the graph has a cycle', async () => {
    const { svc, tx } = setup();
    g(tx).findFirst.mockResolvedValue(null);
    const edges = [
      { module_id: A, requires_module_id: B },
      { module_id: B, requires_module_id: A },
    ];
    const err = await svc
      .saveGraph(actor, 'c1', dto({ edges }))
      .catch((e) => e);
    expect(err).toBeInstanceOf(DomainException);
    expect(err.code).toContain('CYCLE');
    expect(err.details.edge).toEqual(
      expect.objectContaining({ module_id: expect.any(String) }),
    );
    expect(g(tx).create).not.toHaveBeenCalled();
  });

  it('refuses a stale base version', async () => {
    const { svc, tx } = setup();
    g(tx)
      .findFirst.mockResolvedValueOnce(null)
      .mockResolvedValueOnce({ version: 5 });
    await expect(svc.saveGraph(actor, 'c1', dto())).rejects.toMatchObject({
      code: expect.stringContaining('VERSION'),
    });
    g(tx).findFirst.mockResolvedValueOnce(null).mockResolvedValueOnce(null);
    await expect(
      svc.saveGraph(actor, 'c1', dto({ base_version: 1 })),
    ).rejects.toMatchObject({ code: expect.stringContaining('VERSION') });
  });

  it('writes the next immutable version scoped to tenant, school and course', async () => {
    const { svc, tx } = setup();
    g(tx)
      .findFirst.mockResolvedValueOnce(null)
      .mockResolvedValueOnce({ version: 2 });
    g(tx).create.mockResolvedValue({ version: 3, course_id: 'c1' });
    tx.course_units.count.mockResolvedValue(3);
    await expect(
      svc.saveGraph(
        actor,
        'c1',
        dto({
          edges: [
            { module_id: C, requires_module_id: A },
            { module_id: B, requires_module_id: A },
            { module_id: B, requires_module_id: A },
          ],
        }),
      ),
    ).resolves.toEqual({ graph_version: 3, course_id: 'c1' });
    const data = g(tx).create.mock.calls[0][0].data;
    expect(data).toMatchObject({
      tenant_id: 't1',
      organization_id: 'o1',
      course_id: 'c1',
      version: 3,
      created_by: 'u1',
    });
    expect(data.edges).toHaveLength(2);
    expect(tx.course_units.count).toHaveBeenCalled();
  });

  it('maps a unique-violation race to a version conflict and rethrows other errors', async () => {
    const { svc, tx } = setup();
    g(tx).findFirst.mockResolvedValue(null);
    g(tx).findFirst.mockResolvedValueOnce(null).mockResolvedValueOnce(null);
    g(tx).create.mockRejectedValueOnce(
      new Prisma.PrismaClientKnownRequestError('dup', {
        code: 'P2002',
        clientVersion: 'x',
      }),
    );
    await expect(
      svc.saveGraph(actor, 'c1', dto({ base_version: 0 })),
    ).rejects.toMatchObject({ code: expect.stringContaining('VERSION') });
    g(tx).findFirst.mockResolvedValueOnce(null).mockResolvedValueOnce(null);
    g(tx).create.mockRejectedValueOnce(new Error('db'));
    await expect(
      svc.saveGraph(actor, 'c1', dto({ base_version: 0 })),
    ).rejects.toThrow('db');
    g(tx).findFirst.mockResolvedValueOnce(null).mockResolvedValueOnce(null);
    g(tx).create.mockRejectedValueOnce(
      new Prisma.PrismaClientKnownRequestError('x', {
        code: 'P2003',
        clientVersion: 'x',
      }),
    );
    await expect(
      svc.saveGraph(actor, 'c1', dto({ base_version: 0 })),
    ).rejects.toBeInstanceOf(Prisma.PrismaClientKnownRequestError);
  });
});
