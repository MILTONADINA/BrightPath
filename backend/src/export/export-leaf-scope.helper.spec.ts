import { ForbiddenException } from '@nestjs/common';
import {
  GRADE_EXPORT_SELECT,
  gradeExportPage,
  requireExportLeaf,
} from './export-leaf-scope.helper';

describe('requireExportLeaf', () => {
  it('fails closed when no scope was resolved', () => {
    expect(() => requireExportLeaf(undefined)).toThrow(ForbiddenException);
  });
  it('fails closed for a school-scoped actor with no schools', () => {
    expect(() =>
      requireExportLeaf({ tenantWide: false, organizationIds: [] }),
    ).toThrow(ForbiddenException);
  });
  it('allows all schools for a tenant-wide actor', () => {
    expect(
      requireExportLeaf({ tenantWide: true, organizationIds: [] }),
    ).toEqual({
      kind: 'ALL',
    });
  });
  it('returns a copy of the actor school ids', () => {
    const ids = ['s1', 's2'];
    const leaf = requireExportLeaf({ tenantWide: false, organizationIds: ids });
    expect(leaf).toEqual({ kind: 'IN', ids: ['s1', 's2'] });
    expect((leaf as { ids: string[] }).ids).not.toBe(ids);
  });
});

function fakeClient() {
  const calls: Array<[string, ...unknown[]]> = [];
  const q: Record<string, jest.Mock> = {};
  for (const m of ['select', 'eq', 'is', 'in', 'order']) {
    q[m] = jest.fn((...a: unknown[]) => {
      calls.push([m, ...a]);
      return q;
    });
  }
  q.range = jest.fn((...a: unknown[]) => {
    calls.push(['range', ...a]);
    return Promise.resolve({ data: [], error: null });
  });
  const from = jest.fn((t: string) => {
    calls.push(['from', t]);
    return q;
  });
  return { client: { from } as never, calls };
}

describe('gradeExportPage', () => {
  it('applies tenant predicates to the grade and every inner embed before paging', async () => {
    const { client, calls } = fakeClient();
    await gradeExportPage(client, 'T', { kind: 'ALL' }, {})(0, 99);
    expect(calls).toEqual([
      ['from', 'grades'],
      ['select', GRADE_EXPORT_SELECT],
      ['eq', 'tenant_id', 'T'],
      ['eq', 'assessments.tenant_id', 'T'],
      ['eq', 'subjects.tenant_id', 'T'],
      ['eq', 'students.tenant_id', 'T'],
      ['is', 'deleted_at', null],
      ['order', 'id', { ascending: true }],
      ['range', 0, 99],
    ]);
  });

  it('adds the school leaf predicate inside the query for a school-scoped actor', async () => {
    const { client, calls } = fakeClient();
    await gradeExportPage(
      client,
      'T',
      { kind: 'IN', ids: ['s1'] },
      {},
    )(100, 199);
    expect(calls).toContainEqual(['in', 'students.organization_id', ['s1']]);
    expect(calls[calls.length - 1]).toEqual(['range', 100, 199]);
  });

  it('applies the student and term filters when given', async () => {
    const { client, calls } = fakeClient();
    await gradeExportPage(
      client,
      'T',
      { kind: 'ALL' },
      { studentId: 'st', termId: 'tm' },
    )(0, 9);
    expect(calls).toContainEqual(['eq', 'student_id', 'st']);
    expect(calls).toContainEqual(['eq', 'term_id', 'tm']);
  });
});
