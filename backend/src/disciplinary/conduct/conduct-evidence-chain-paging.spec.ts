import { Test } from '@nestjs/testing';
import { PrismaService } from '../../prisma/prisma.service';
import { loadChain } from './conduct-evidence-custody.helper';

const findMany = jest.fn();

function rowsFor(count: number) {
  return Array.from({ length: count }, (_, i) => ({
    seq: i + 1,
    kind: 'collected',
    object_digest: `digest-${i + 1}`,
    custodian_id: 'custodian-1',
    chain_digest: `chain-${i + 1}`,
    created_at: new Date('2026-11-10T00:00:00Z'),
  }));
}

describe('FR-005 custody chain is read in bounded pages, never truncated', () => {
  it('returns every link of a chain longer than one page, in order', async () => {
    const all = rowsFor(230);
    findMany.mockImplementation(async (args: { skip: number; take: number }) =>
      all.slice(args.skip, args.skip + args.take),
    );
    const module = await Test.createTestingModule({
      providers: [
        {
          provide: PrismaService,
          useValue: { conduct_custody_events: { findMany } },
        },
      ],
    }).compile();

    const chain = await loadChain(
      module.get(PrismaService),
      'tenant-1',
      'evidence-1',
    );

    expect(chain).toHaveLength(230);
    expect(chain.map((r) => r.seq)).toEqual(all.map((r) => r.seq));
    expect(findMany.mock.calls.every(([a]) => a.take <= 100)).toBe(true);
    expect(findMany.mock.calls[0][0]).toMatchObject({
      where: { tenant_id: 'tenant-1', evidence_item_id: 'evidence-1' },
    });
  });
});
