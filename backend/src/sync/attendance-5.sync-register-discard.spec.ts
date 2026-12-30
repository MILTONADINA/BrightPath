import { ConflictException } from '@nestjs/common';
import { deleteUnapprovedAttendanceRecord } from './sync-attendance-record-delete.helper';

const TENANT = '11111111-1111-4111-8111-111111111111';
const ORG = '66666666-6666-4666-8666-666666666666';
const ACTOR = '99999999-9999-4999-8999-999999999999';
const ID = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';

/** attendance-5, offline path: only a draft register is discarded, with an audit fact. */
describe('attendance-5: the offline register delete discards a draft only', () => {
  function db(status: string) {
    return {
      attendance_records: {
        findFirst: jest.fn().mockResolvedValue({
          status,
          organization_id: ORG,
          class_id: 'c-1',
          date: new Date('2026-08-14'),
        }),
      },
      $executeRaw: jest.fn().mockResolvedValue(1),
      audit_logs: { create: jest.fn().mockResolvedValue({}) },
    };
  }
  const run = (d: ReturnType<typeof db>) =>
    deleteUnapprovedAttendanceRecord(d as never, ID, TENANT, ACTOR);

  it.each(['completed', 'submitted', 'approved'])(
    'refuses a %s (committed) register before any DELETE',
    async (status) => {
      const d = db(status);
      await expect(run(d)).rejects.toBeInstanceOf(ConflictException);
      expect(d.$executeRaw).not.toHaveBeenCalled();
      expect(d.audit_logs.create).not.toHaveBeenCalled();
    },
  );

  it('deletes a draft only (status predicate in the DELETE) and writes the audit fact', async () => {
    const d = db('draft');
    await run(d);
    expect((d.$executeRaw.mock.calls[0][0] as string[]).join('?')).toContain(
      "status = 'draft'",
    );
    expect(d.audit_logs.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        tenant_id: TENANT,
        user_id: ACTOR,
        action: 'DELETE',
        resource_type: 'AttendanceRecord',
        resource_id: ID,
      }),
    });
  });
});
