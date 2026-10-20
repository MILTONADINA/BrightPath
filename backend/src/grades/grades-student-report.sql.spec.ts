import {
  queryGradeCardAverages,
  querySubjectTermCells,
} from './grades-student-report.helper';

const TOMBSTONE = 'a.deleted_at IS NULL';

/** Every `EXISTS ( ... )` block of the flattened statement. */
function existsBlocks(sql: string): string[] {
  const blocks: string[] = [];
  let from = 0;
  for (;;) {
    const start = sql.indexOf('EXISTS (', from);
    if (start < 0) return blocks;
    const end = sql.indexOf(')', start);
    blocks.push(sql.slice(start, end));
    from = end;
  }
}

async function capture(learnerOnly: boolean): Promise<string[]> {
  const queryRaw = jest.fn().mockResolvedValue([]);
  const prisma = { $queryRaw: queryRaw } as never;
  await queryGradeCardAverages(prisma, 'tenant-1', 'student-1', learnerOnly);
  await querySubjectTermCells(prisma, 'tenant-1', 'student-1', learnerOnly);
  return queryRaw.mock.calls.map(([query]) =>
    (query as { strings: string[] }).strings.join(' '),
  );
}

describe('student report SQL tombstone predicates (INV-CONTRACT-031)', () => {
  it('staff statements have exactly one EXISTS and it filters tombstones', async () => {
    for (const sql of await capture(false)) {
      const blocks = existsBlocks(sql);
      expect(blocks).toHaveLength(1);
      expect(blocks[0]).toContain(TOMBSTONE);
    }
  });

  it('learner statements filter tombstones in BOTH EXISTS clauses', async () => {
    for (const sql of await capture(true)) {
      const blocks = existsBlocks(sql);
      expect(blocks).toHaveLength(2);
      for (const block of blocks) expect(block).toContain(TOMBSTONE);
      expect(sql.split(TOMBSTONE)).toHaveLength(3);
    }
  });
});
