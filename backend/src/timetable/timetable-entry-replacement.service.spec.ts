import { ConflictException, NotFoundException } from '@nestjs/common';
import { TimetableEntryReplacementService } from './timetable-entry-replacement.service';

describe('TimetableEntryReplacementService', () => {
  const row = {
    class_section_id: '11111111-1111-4111-8111-111111111111',
    subject_id: '22222222-2222-4222-8222-222222222222',
    teacher_id: '33333333-3333-4333-8333-333333333333',
    day_of_week: 'monday',
    period_number: 1,
    start_time: '08:00',
    end_time: '09:00',
    room: 'A1',
  };

  function fixture(options?: { target?: boolean; conflict?: boolean }) {
    const events: string[] = [];
    const record = (name: string, result: unknown) =>
      jest.fn(async () => {
        events.push(name);
        return result;
      });
    const tx = {
      $queryRaw: record('lock', []),
      timetables: {
        findFirst: record(
          'target',
          options?.target === false
            ? null
            : { id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa' },
        ),
        findMany: jest.fn(async ({ where }: any) =>
          where.id.in.map((id: string) => ({ id, organization_id: 'org-1' })),
        ),
        updateMany: record('touch', { count: 1 }),
      },
      class_sections: {
        findMany: jest.fn(async ({ where }: any) =>
          where.id.in.map((id: string) => ({
            id,
            classes: { organization_id: 'org-1' },
            programs: null,
          })),
        ),
      },
      subjects: {
        findMany: jest.fn(async ({ where }: any) =>
          where.id.in.map((id: string) => ({
            id,
            departments: { organization_id: 'org-1' },
          })),
        ),
      },
      staff: {
        findMany: jest.fn(async ({ where }: any) =>
          where.id.in.map((id: string) => ({ id, organization_id: 'org-1' })),
        ),
      },
      timetable_entries: {
        deleteMany: record('delete', { count: 2 }),
        findMany: record(
          'conflicts',
          options?.conflict
            ? [
                {
                  timetable_id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
                  ...row,
                  start_time: new Date('1970-01-01T08:00:00Z'),
                  end_time: new Date('1970-01-01T09:00:00Z'),
                },
              ]
            : [],
        ),
        createMany: record('create', { count: 1 }),
      },
    };
    const prisma = {
      user_roles: {
        findMany: jest
          .fn()
          .mockResolvedValue([{ role: 'admin', organization_id: 'org-1' }]),
      },
      $transaction: jest.fn(async (callback: (client: any) => unknown) =>
        callback(tx),
      ),
    };
    return {
      service: new TimetableEntryReplacementService(prisma as any),
      prisma,
      tx,
      events,
    };
  }

  it('locks, validates, deletes, creates and touches the parent in one transaction', async () => {
    const { service, prisma, tx, events } = fixture();
    const result = await service.replace(
      'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
      [row],
      'tenant-1',
      'user-1',
    );

    expect(result).toEqual({ success: true, deleted: 2, created: 1 });
    expect(prisma.$transaction).toHaveBeenCalledWith(expect.any(Function), {
      maxWait: 2_000,
      timeout: 10_000,
    });
    expect(events).toEqual([
      'lock',
      'target',
      'delete',
      'conflicts',
      'create',
      'touch',
    ]);
    expect(tx.timetable_entries.deleteMany).toHaveBeenCalledWith({
      where: {
        timetable_id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
        tenant_id: 'tenant-1',
      },
    });
    expect(tx.timetable_entries.createMany.mock.calls[0][0].data[0]).toEqual(
      expect.objectContaining({
        timetable_id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
        tenant_id: 'tenant-1',
        class_section_id: row.class_section_id,
      }),
    );
  });

  it('supports an intentional atomic clear without calling createMany', async () => {
    const { service, tx } = fixture();
    await expect(
      service.replace(
        'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
        [],
        'tenant-1',
        'user-1',
      ),
    ).resolves.toEqual({ success: true, deleted: 2, created: 0 });
    expect(tx.timetable_entries.createMany).not.toHaveBeenCalled();
  });

  it('fails before deletion when the tenant-scoped target is absent', async () => {
    const { service, tx } = fixture({ target: false });
    await expect(
      service.replace(
        'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
        [row],
        'tenant-1',
        'user-1',
      ),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(tx.timetable_entries.deleteMany).not.toHaveBeenCalled();
  });

  it('keeps validation, deletion and conflict rejection inside one transaction', async () => {
    const { service, tx } = fixture({ conflict: true });
    await expect(
      service.replace(
        'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
        [row],
        'tenant-1',
        'user-1',
      ),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(tx.timetable_entries.deleteMany).toHaveBeenCalledTimes(1);
    expect(tx.timetable_entries.createMany).not.toHaveBeenCalled();
  });
});
