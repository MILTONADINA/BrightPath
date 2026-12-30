import { Prisma } from '@prisma/client';
import {
  NET_ALLOCATION_ID_BATCH,
  readInvoiceNetAllocations,
} from './invoice-ledger-projection.helper';

const TENANT = '11111111-1111-4111-8111-111111111111';
const POSTGRES_BIND_LIMIT = 65_535;
const idOf = (n: number) =>
  `${n.toString(16).padStart(8, '0')}-aaaa-4aaa-8aaa-aaaaaaaaaaaa`;

/** Answers each query with a net allocation for the ids it was asked about. */
function recordingClient() {
  const bindCounts: number[] = [];
  const client = {
    $queryRaw: jest.fn((query: Prisma.Sql) => {
      bindCounts.push(query.values.length);
      const asked = query.values.filter(
        (value): value is string =>
          typeof value === 'string' && value !== TENANT,
      );
      return Promise.resolve(
        asked.map((id) => ({
          obligation_id: id.toLowerCase(),
          net_allocated: new Prisma.Decimal(1),
        })),
      );
    }),
  };
  return { client, bindCounts };
}

describe('invoice net-allocation lookup stays under the bind-parameter limit', () => {
  it('reads a complete export of 200,000 invoices in bounded batches and returns every id', async () => {
    const ids = Array.from({ length: 200_000 }, (_, n) => idOf(n));
    const { client, bindCounts } = recordingClient();
    const net = await readInvoiceNetAllocations(client, TENANT, ids);
    expect(Math.max(...bindCounts)).toBeLessThan(POSTGRES_BIND_LIMIT);
    expect(Math.max(...bindCounts)).toBeLessThanOrEqual(
      NET_ALLOCATION_ID_BATCH + 1,
    );
    expect(bindCounts).toHaveLength(
      Math.ceil(ids.length / NET_ALLOCATION_ID_BATCH),
    );
    expect(net.size).toBe(ids.length);
    expect(net.get(ids[0])?.toFixed(2)).toBe('1.00');
    expect(net.get(ids[ids.length - 1])?.toFixed(2)).toBe('1.00');
  });

  it('keeps the caller spelling across a batch boundary', async () => {
    const ids = Array.from({ length: NET_ALLOCATION_ID_BATCH + 3 }, (_, n) =>
      idOf(n).toUpperCase(),
    );
    const { client } = recordingClient();
    const net = await readInvoiceNetAllocations(client, TENANT, ids);
    expect(net.size).toBe(ids.length);
    expect(net.has(ids[NET_ALLOCATION_ID_BATCH])).toBe(true);
    expect(net.has(ids[NET_ALLOCATION_ID_BATCH + 2])).toBe(true);
  });

  it('asks nothing for an empty list', async () => {
    const { client } = recordingClient();
    expect((await readInvoiceNetAllocations(client, TENANT, [])).size).toBe(0);
    expect(client.$queryRaw).not.toHaveBeenCalled();
  });
});
