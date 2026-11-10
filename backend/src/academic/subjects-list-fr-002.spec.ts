import 'reflect-metadata';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { ListSubjectsQueryDto } from './dto/list-subjects-query.dto';
import { listSubjectsPage } from './subjects-read.helper';

const UUID_A = '00000000-0000-4000-8000-00000000000a';

async function check(input: Record<string, unknown>) {
  const dto = plainToInstance(ListSubjectsQueryDto, input);
  return validate(dto, { whitelist: true, forbidNonWhitelisted: true });
}

function prismaFor(rows: { id: string }[], total: number) {
  return {
    subjects: {
      findMany: jest.fn().mockResolvedValue(rows),
      count: jest.fn().mockResolvedValue(total),
      groupBy: jest.fn().mockResolvedValue([]),
    },
  };
}

describe('FR-002 subject list contract (keyset, bounded, whitelisted)', () => {
  it('rejects a page above 100 and a page size of zero', async () => {
    expect(await check({ limit: 101 })).not.toHaveLength(0);
    expect(await check({ limit: 0 })).not.toHaveLength(0);
    expect(await check({ limit: 100 })).toHaveLength(0);
  });

  it('rejects the retired offset parameter and a non-uuid cursor', async () => {
    expect(await check({ page: 2 })).not.toHaveLength(0);
    expect(await check({ after: 'not-a-uuid' })).not.toHaveLength(0);
    expect(await check({ after: UUID_A })).toHaveLength(0);
  });

  it('defaults to 25 rows and returns a cursor only when more rows exist', async () => {
    const prisma = prismaFor(
      [{ id: '00000000-0000-4000-8000-000000000001' }],
      1,
    );
    const page = await listSubjectsPage(
      prisma as never,
      't1',
      plainToInstance(ListSubjectsQueryDto, {}),
    );
    expect(prisma.subjects.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ take: 26, orderBy: { id: 'asc' } }),
    );
    expect(page.meta).toEqual({
      total: 1,
      limit: 25,
      hasMore: false,
      nextCursor: null,
    });
  });

  it('emits the last returned id as nextCursor when a further row exists', async () => {
    const rows = [
      { id: '00000000-0000-4000-8000-000000000001' },
      { id: '00000000-0000-4000-8000-000000000002' },
      { id: '00000000-0000-4000-8000-000000000003' },
    ];
    const prisma = prismaFor(rows, 3);
    const page = await listSubjectsPage(
      prisma as never,
      't1',
      plainToInstance(ListSubjectsQueryDto, { limit: 2 }),
    );
    expect(page.data).toHaveLength(2);
    expect(page.meta).toEqual({
      total: 3,
      limit: 2,
      hasMore: true,
      nextCursor: '00000000-0000-4000-8000-000000000002',
    });
  });

  it('scopes the keyset read to the tenant and the cursor id', async () => {
    const prisma = prismaFor([], 0);
    await listSubjectsPage(
      prisma as never,
      't1',
      plainToInstance(ListSubjectsQueryDto, { after: UUID_A }),
    );
    expect(prisma.subjects.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          tenant_id: 't1',
          id: { gt: UUID_A },
        }),
      }),
    );
  });
});
