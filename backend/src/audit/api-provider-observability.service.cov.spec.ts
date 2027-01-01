import {
  ApiProviderObservabilityService,
  MAX_LINKS_PER_OPERATION,
} from './api-provider-observability.service';

const link = (op: string, i: number) => ({
  operation_id: op,
  link_kind: 'EVIDENCE',
  evidence_kind: null,
  declared_evidence_kinds: [],
  reference: `ref-${i}`,
  artifact_digest: null,
});

function build(ops: string[], rows: ReturnType<typeof link>[]) {
  const findMany = jest
    .fn()
    .mockResolvedValueOnce(ops.map((operation_id) => ({ operation_id })))
    .mockResolvedValueOnce(rows);
  const record = jest.fn();
  const svc = new ApiProviderObservabilityService(
    { operation_evidence_links: { findMany } } as never,
    { record, snapshot: () => ({ counters: { x: 1 } }) } as never,
  );
  return { svc, findMany, record };
}

describe('ApiProviderObservabilityService', () => {
  const OLD = process.env;
  afterEach(() => {
    process.env = OLD;
  });

  it('exposes no artifact binding when the environment names none', () => {
    process.env = { ...OLD };
    delete process.env.VERCEL_GIT_COMMIT_SHA;
    const { svc } = build([], []);
    expect(svc.currentBinding()).toBeNull();
  });

  it('clamps the page size, keysets on after, and reports a next cursor with no activation', async () => {
    const { svc, findMany } = build(['a', 'b', 'c'], []);
    const res = await svc.listOperationEvidence({
      limit: 2,
      after: 'a0',
    } as never);
    expect(findMany.mock.calls[0][0]).toMatchObject({
      where: { operation_id: { gt: 'a0' } },
      orderBy: { operation_id: 'asc' },
      take: 3,
    });
    expect(res.data.map((d) => d.operation_id)).toEqual(['a', 'b']);
    expect(res.next_cursor).toBe('b');
    expect(res.activates).toBe(false);
    const huge = build([], []);
    await huge.svc.listOperationEvidence({ limit: 1000 } as never);
    expect(huge.findMany.mock.calls[0][0].take).toBe(101);
    expect(huge.findMany).toHaveBeenCalledTimes(1);
    const low = build([], []);
    await low.svc.listOperationEvidence({ limit: 0 } as never);
    expect(low.findMany.mock.calls[0][0].take).toBe(2);
  });

  it('marks an operation with more links than the bound incomplete and records the signal', async () => {
    const rows = Array.from({ length: MAX_LINKS_PER_OPERATION + 1 }, (_, i) =>
      link('op1', i),
    );
    const { svc, findMany, record } = build(['op1'], rows);
    const res = await svc.listOperationEvidence({} as never);
    expect(res.data[0].completion).toBe('incomplete');
    expect(res.data[0].reasons).toContain('link_bound_exceeded');
    expect(res.data[0].links).toBeDefined();
    expect(record).toHaveBeenCalledWith('evidence_incomplete_total');
    expect(findMany.mock.calls[1][0].where).toEqual({
      operation_id: { in: ['op1'] },
      OR: [
        {
          publication: {
            is: {
              result: 'passed',
              effective_from: { lte: expect.any(Date) },
              effective_to: { gt: expect.any(Date) },
              successor: { is: null },
            },
          },
        },
        { operator_record: { is: { successor: { is: null } } } },
      ],
    });
    expect(res.next_cursor).toBeNull();
  });

  it('snapshots signals with the budget configuration status', () => {
    const { svc } = build([], []);
    const snap = svc.signalSnapshot();
    expect(snap.counters).toEqual({ x: 1 });
    expect(snap).toHaveProperty('budget_config_status');
    expect(snap).toHaveProperty('budget_config_version');
  });
});
