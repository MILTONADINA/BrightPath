import { assertEntriesEnrolledInRecordClasses } from './attendance-entries-enrollment.helper';

describe('assertEntriesEnrolledInRecordClasses', () => {
  it('does nothing when there are no entries', async () => {
    const findMany = jest.fn();
    await assertEntriesEnrolledInRecordClasses(
      { attendance_records: { findMany } } as never,
      [],
      'tenant-1',
      jest.fn(),
    );
    expect(findMany).not.toHaveBeenCalled();
  });
});
