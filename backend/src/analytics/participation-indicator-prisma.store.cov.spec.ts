import { ParticipationIndicatorPrismaStore } from './participation-indicator-prisma.store';

jest.mock('./participation-assignment.helper', () => ({
  isStaffAssignedToSection: jest.fn(async () => true),
}));

const scope = { tenantId: 'tenant-1', organizationId: 'school-1' };
const window = {
  start: new Date('2026-01-01T00:00:00Z'),
  end: new Date('2026-02-01T00:00:00Z'),
};

describe('ParticipationIndicatorPrismaStore', () => {
  it('requires a section in the leaf before an assignment check', async () => {
    const findFirst = jest
      .fn()
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({ id: 'sec-1' });
    const store = new ParticipationIndicatorPrismaStore(
      { class_sections: { findFirst } } as never,
      { availability: jest.fn() } as never,
    );
    await expect(
      store.isStaffAssignedToClass(scope, 'actor-1', 'sec-1'),
    ).resolves.toBe(false);
    await expect(
      store.isStaffAssignedToClass(scope, 'actor-1', 'sec-1'),
    ).resolves.toBe(true);
    expect(findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          id: 'sec-1',
          tenant_id: 'tenant-1',
          classes: { is: { organization_id: 'school-1' } },
        }),
      }),
    );
  });

  it('delegates collection availability', async () => {
    const availability = jest.fn().mockResolvedValue('ALLOWED');
    const store = new ParticipationIndicatorPrismaStore(
      {} as never,
      { availability } as never,
    );
    await expect(
      store.collectionAvailability(scope, 'attendance'),
    ).resolves.toBe('ALLOWED');
    expect(availability).toHaveBeenCalledWith(scope, 'attendance');
  });

  it('maps definition inputs and returns null when missing', async () => {
    const row = {
      id: 'def-1',
      code: 'on-time',
      version_no: 2,
      inputs: ['submissions_on_time', 4],
      window_days: 14,
      formula_ref: 'f',
      permitted_use: 'support',
      approved_by: 'appr',
      effective_from: new Date('2026-01-01T00:00:00Z'),
      effective_to: null,
    };
    const findFirst = jest
      .fn()
      .mockResolvedValueOnce(row)
      .mockResolvedValueOnce({ ...row, inputs: null })
      .mockResolvedValueOnce(null);
    const store = new ParticipationIndicatorPrismaStore(
      { participation_indicator_definitions: { findFirst } } as never,
      {} as never,
    );
    await expect(store.findDefinition(scope, 'def-1')).resolves.toMatchObject({
      inputs: ['submissions_on_time'],
      version: 2,
    });
    await expect(store.findDefinition(scope, 'def-1')).resolves.toMatchObject({
      inputs: [],
    });
    await expect(store.findDefinition(scope, 'missing')).resolves.toBeNull();
  });

  it('pages enrolled learners with and without a cursor', async () => {
    const findMany = jest.fn().mockResolvedValue([{ id: 'stu-1' }]);
    const store = new ParticipationIndicatorPrismaStore(
      { students: { findMany } } as never,
      {} as never,
    );
    await expect(
      store.findClassLearnerIds(scope, 'sec-1', 'stu-0', 10),
    ).resolves.toEqual(['stu-1']);
    expect(findMany.mock.calls[0][0].where.id).toEqual({ gt: 'stu-0' });
    await store.findClassLearnerIds(scope, 'sec-1', null, 10);
    expect(findMany.mock.calls[1][0].where.id).toBeUndefined();
  });

  it('reads each source and misses a learner outside the leaf', async () => {
    const students = {
      findFirst: jest
        .fn()
        .mockResolvedValueOnce(null)
        .mockResolvedValue({ id: 'stu-1' }),
    };
    const $queryRaw = jest
      .fn()
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([{ n: 4 }]);
    const count = jest.fn().mockResolvedValue(2);
    const store = new ParticipationIndicatorPrismaStore(
      { students, $queryRaw, material_progress: { count } } as never,
      {} as never,
    );
    await expect(
      store.readSource(scope, 'stu-1', 'submissions_on_time', window),
    ).resolves.toEqual({ status: 'MISSING' });
    await expect(
      store.readSource(scope, 'stu-1', 'submissions_on_time', window),
    ).resolves.toEqual({ status: 'PRESENT', count: 0 });
    await expect(
      store.readSource(scope, 'stu-1', 'submissions_on_time', window),
    ).resolves.toEqual({ status: 'PRESENT', count: 4 });
    await expect(
      store.readSource(scope, 'stu-1', 'materials_opened', window),
    ).resolves.toEqual({ status: 'PRESENT', count: 2 });
    expect(count).toHaveBeenCalledWith({
      where: expect.objectContaining({
        tenant_id: 'tenant-1',
        student_id: 'stu-1',
      }),
    });
    await expect(
      store.readSource(scope, 'stu-1', 'forum_posts', window),
    ).resolves.toEqual({ status: 'MISSING' });
  });

  it('replays a stored indicator value and inserts a new one', async () => {
    const findFirst = jest
      .fn()
      .mockResolvedValueOnce({ id: 'existing' })
      .mockResolvedValueOnce(null);
    const create = jest.fn().mockResolvedValue({ id: 'created' });
    const store = new ParticipationIndicatorPrismaStore(
      { participation_indicator_values: { findFirst, create } } as never,
      {} as never,
    );
    const row = {
      definitionId: 'def-1',
      studentId: 'stu-1',
      windowStart: window.start,
      windowEnd: window.end,
      value: null,
      completeness: { present: ['a'], missing: [], stale: [] },
    };
    await expect(store.saveIndicatorValue(scope, row)).resolves.toBe(
      'existing',
    );
    await expect(store.saveIndicatorValue(scope, row)).resolves.toBe('created');
    expect(create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        tenant_id: 'tenant-1',
        organization_id: 'school-1',
        value: null,
      }),
      select: { id: true },
    });
  });
});
