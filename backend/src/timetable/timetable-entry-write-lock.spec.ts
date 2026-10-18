import { TimetableEntriesService } from './timetable-entries.service';

describe('TimetableEntriesService — transactional conflict lock ordering', () => {
  let events: string[];
  let inTransaction: boolean;
  let tx: any;
  let prisma: any;
  let service: TimetableEntriesService;

  const entry = {
    timetable_id: 'tt-1',
    class_section_id: 'section-1',
    subject_id: 'subject-1',
    teacher_id: 'teacher-1',
    day_of_week: 'monday',
    period_number: 1,
    start_time: '08:00',
    end_time: '09:00',
    room: 'Lab 1',
  };

  beforeEach(() => {
    events = [];
    inTransaction = false;
    const echoTimetables = jest.fn(({ where }: any) =>
      Promise.resolve(
        where.id.in.map((id: string) => ({ id, organization_id: 'org-1' })),
      ),
    );
    const echoClassSections = jest.fn(({ where }: any) =>
      Promise.resolve(
        where.id.in.map((id: string) => ({
          id,
          classes: { organization_id: 'org-1' },
          programs: null,
        })),
      ),
    );
    const echoSubjects = jest.fn(({ where }: any) =>
      Promise.resolve(
        where.id.in.map((id: string) => ({
          id,
          departments: { organization_id: 'org-1' },
        })),
      ),
    );
    const echoStaff = jest.fn(({ where }: any) =>
      Promise.resolve(
        where.id.in.map((id: string) => ({ id, organization_id: 'org-1' })),
      ),
    );
    const record = (name: string, result: unknown) =>
      jest.fn(() => {
        expect(inTransaction).toBe(true);
        events.push(name);
        return Promise.resolve(result);
      });
    tx = {
      timetables: { findMany: echoTimetables },
      class_sections: { findMany: echoClassSections },
      subjects: { findMany: echoSubjects },
      staff: { findMany: echoStaff },
      timetable_entries: {
        findFirst: record('find', {
          id: 'entry-1',
          tenant_id: 'tenant-1',
          ...entry,
          start_time: new Date('1970-01-01T08:00:00Z'),
          end_time: new Date('1970-01-01T09:00:00Z'),
        }),
        findMany: record('candidates', []),
        count: record('count', 0),
        create: record('create', { id: 'entry-1' }),
        createMany: record('createMany', { count: 2 }),
        update: record('update', { id: 'entry-1' }),
      },
      $queryRaw: record('lock', []),
    };
    prisma = {
      user_roles: {
        findMany: jest
          .fn()
          .mockResolvedValue([{ role: 'admin', organization_id: 'org-1' }]),
      },
      $transaction: jest.fn(async (callback: (client: any) => unknown) => {
        events.push('transaction');
        inTransaction = true;
        try {
          return await callback(tx);
        } finally {
          inTransaction = false;
        }
      }),
    };
    service = new TimetableEntriesService(prisma);
  });

  function expectLockConflictWriteOrder(write: string) {
    expect(prisma.$transaction).toHaveBeenCalledWith(expect.any(Function), {
      maxWait: 2_000,
      timeout: 10_000,
    });
    expect(events.indexOf('lock')).toBeGreaterThan(
      events.indexOf('transaction'),
    );
    expect(events.indexOf('lock')).toBeLessThan(events.indexOf('candidates'));
    expect(events.indexOf('candidates')).toBeLessThan(events.indexOf(write));

    const sql = tx.$queryRaw.mock.calls[0][0];
    expect(JSON.stringify(sql.strings)).toMatch(
      /tenant_id[\s\S]*ORDER BY\s+id[\s\S]*FOR UPDATE/i,
    );
    expect(sql.values).toContain('tenant-1');
  }

  it('locks inside createEntry transaction before candidate query and create', async () => {
    await service.createEntry(entry as any, 'tenant-1');

    expectLockConflictWriteOrder('create');
  });

  it('locks every bulk scope before one candidate query and createMany', async () => {
    await service.bulkCreateEntries(
      [
        entry,
        {
          ...entry,
          timetable_id: 'tt-2',
          class_section_id: 'section-2',
          teacher_id: 'teacher-2',
        },
      ] as any,
      'tenant-1',
    );

    expectLockConflictWriteOrder('createMany');
    expect(tx.$queryRaw.mock.calls[0][0].values).toEqual(
      expect.arrayContaining(['tt-1', 'tt-2']),
    );
  });

  it('locks the merged update scope before candidate query and update', async () => {
    await service.updateEntry('entry-1', 'tenant-1', {
      room: 'Lab 2',
    });

    expect(events.indexOf('find')).toBeLessThan(events.indexOf('lock'));
    // The first find only discovers the parent; the second is the authoritative
    // merge snapshot and must occur after the lock has serialized PATCHes.
    expect(events.indexOf('lock')).toBeLessThan(events.lastIndexOf('find'));
    expect(events.lastIndexOf('find')).toBeLessThan(
      events.indexOf('candidates'),
    );
    expectLockConflictWriteOrder('update');
    expect(tx.timetable_entries.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 'entry-1', tenant_id: 'tenant-1' },
      }),
    );
  });

  it('re-reads after locking so a waiting PATCH checks the committed fields', async () => {
    const beforeLock = {
      id: 'entry-1',
      tenant_id: 'tenant-1',
      ...entry,
      start_time: new Date('1970-01-01T08:00:00Z'),
      end_time: new Date('1970-01-01T09:00:00Z'),
    };
    const afterLock = { ...beforeLock, day_of_week: 'tuesday' };
    tx.timetable_entries.findFirst = jest
      .fn()
      .mockImplementationOnce(() => {
        expect(inTransaction).toBe(true);
        events.push('find');
        return Promise.resolve({ timetable_id: 'tt-1' });
      })
      .mockImplementationOnce(() => {
        expect(inTransaction).toBe(true);
        events.push('find');
        return Promise.resolve(afterLock);
      });

    await service.updateEntry('entry-1', 'tenant-1', {
      teacher_id: 'teacher-2',
    });

    const where = tx.timetable_entries.findMany.mock.calls[0][0].where;
    expect(where.OR).toContainEqual({
      timetable_id: 'tt-1',
      day_of_week: 'tuesday',
    });
    expect(where.AND[0].OR).toContainEqual({ teacher_id: 'teacher-2' });
    expect(events.indexOf('lock')).toBeLessThan(events.lastIndexOf('find'));
    expect(events.lastIndexOf('find')).toBeLessThan(
      events.indexOf('candidates'),
    );
  });
});
