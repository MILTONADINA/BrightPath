import { loadKeyEvents } from './transcript-issuer-key-store.helper';

describe('loadKeyEvents complete read (INV-TRUTH-004)', () => {
  it('returns every event across pages without dropping the tail', async () => {
    const all = Array.from({ length: 501 }, (_, i) => ({
      id: `e-${String(i).padStart(4, '0')}`,
      key_version: i,
      event_kind: i === 500 ? 'revoked' : 'registered',
      superseded_by_version: null,
    }));
    const findMany = jest.fn(
      async (args: {
        take: number;
        cursor?: { id: string };
        skip?: number;
      }) => {
        const start = args.cursor
          ? all.findIndex((r) => r.id === args.cursor?.id) + (args.skip ?? 0)
          : 0;
        return all.slice(start, start + args.take);
      },
    );
    const client = { transcript_issuer_key_events: { findMany } };
    const events = await loadKeyEvents(client as never, 't1', 'i1');
    expect(events).toHaveLength(501);
    expect(events[500].event_kind).toBe('revoked');
    expect(findMany).toHaveBeenCalledTimes(2);
    expect(findMany.mock.calls[0][0]).toMatchObject({ take: 500 });
    expect(findMany.mock.calls[0][0]).toHaveProperty('where', {
      tenant_id: 't1',
      issuer_id: 'i1',
    });
  });
});
