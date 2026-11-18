import {
  assertDepartmentStructure,
  requireStructureRule,
} from './university-department-structure.helper';

/** FR-017 department structure: rule source failures and nested parents. */
const scope = {
  tenantId: 't1',
  organizationId: 'org-a',
  actorId: 'u1',
  operation: 'department.write',
} as never;
const nesting = { model: 'flat', allowDepartmentNesting: true } as never;
const reasonOf = (e: unknown) =>
  (e as { getResponse(): { details?: { reason?: string } } }).getResponse()
    .details?.reason;

describe('requireStructureRule', () => {
  it('a failing rule source is treated as no rule and refuses', async () => {
    const source = {
      currentRule: jest.fn().mockRejectedValue(new Error('down')),
    };
    await expect(
      requireStructureRule(source as never, scope),
    ).rejects.toMatchObject({
      response: expect.objectContaining({
        code: 'TERTIARY.STRUCTURE.RULE_MISSING',
      }),
    });
    expect(source.currentRule).toHaveBeenCalledWith('t1', 'org-a');
  });
});

describe('assertDepartmentStructure nested parents', () => {
  const request = {
    departmentStableId: 'dept-child',
    facultyVersionId: null,
    parentDepartmentVersionId: 'pv-1',
  };
  const tx = (parent: unknown, current: unknown) => ({
    department_versions: {
      findFirst: jest
        .fn()
        .mockResolvedValueOnce(parent)
        .mockResolvedValueOnce(current),
    },
  });

  it('accepts the current published parent of another department, scoped to the leaf', async () => {
    const db = tx({ id: 'pv-1', stable_id: 'dept-parent' }, { id: 'pv-1' });
    await expect(
      assertDepartmentStructure(db as never, scope, nesting, request),
    ).resolves.toBeUndefined();
    expect(db.department_versions.findFirst).toHaveBeenNthCalledWith(2, {
      where: {
        tenant_id: 't1',
        organization_id: 'org-a',
        stable_id: 'dept-parent',
        publication_state: 'published',
      },
      orderBy: { version_no: 'desc' },
      select: { id: true },
    });
  });

  it('refuses a parent from another school, itself, or a stale parent version', async () => {
    const cases: Array<[unknown, unknown, string]> = [
      [null, null, 'cross_school_parent'],
      [{ id: 'pv-1', stable_id: 'dept-child' }, null, 'cycle'],
      [
        { id: 'pv-1', stable_id: 'dept-parent' },
        { id: 'pv-2' },
        'stale_parent',
      ],
      [{ id: 'pv-1', stable_id: 'dept-parent' }, null, 'stale_parent'],
    ];
    for (const [parent, current, reason] of cases) {
      const error = await assertDepartmentStructure(
        tx(parent, current) as never,
        scope,
        nesting,
        request,
      ).catch((e: unknown) => e);
      expect(reasonOf(error)).toBe(reason);
    }
  });
});
