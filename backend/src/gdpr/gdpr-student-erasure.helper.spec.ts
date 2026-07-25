import {
  anonymizeStudentRecords,
  ERASED_DATE_OF_BIRTH,
} from './gdpr-student-erasure.helper';

describe('anonymizeStudentRecords', () => {
  const now = new Date('2026-07-24T10:00:00.000Z');

  const makeTx = (count = 2) =>
    ({
      students: { updateMany: jest.fn().mockResolvedValue({ count }) },
    }) as any;

  it('returns 0 and issues no query when there are no student ids', async () => {
    const tx = makeTx();
    await expect(
      anonymizeStudentRecords(tx, 'tn1', [], 'abc123def456', now),
    ).resolves.toBe(0);
    expect(tx.students.updateMany).not.toHaveBeenCalled();
  });

  it('scopes the update by tenant_id as well as the student ids', async () => {
    const tx = makeTx(2);

    const count = await anonymizeStudentRecords(
      tx,
      'tn1',
      ['s1', 's2'],
      'abc123def456',
      now,
    );

    expect(count).toBe(2);
    expect(tx.students.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: { in: ['s1', 's2'] }, tenant_id: 'tn1' },
      }),
    );
  });

  it('never nulls a NOT NULL column and nulls every nullable PII column', async () => {
    const tx = makeTx(1);
    await anonymizeStudentRecords(tx, 'tn1', ['s1'], 'abc123def456', now);
    const { data } = tx.students.updateMany.mock.calls[0][0];

    // NOT NULL in schema.prisma: first_name, last_name, date_of_birth.
    expect(data.first_name).toBe('ERASED');
    expect(data.last_name).toBe('ERASED_abc123def456');
    expect(data.date_of_birth).toEqual(ERASED_DATE_OF_BIRTH);

    // Nullable PII.
    expect(data.middle_name).toBeNull();
    expect(data.preferred_name).toBeNull();
    expect(data.national_id).toBeNull();
    expect(data.photo_url).toBeNull();
    expect(data.special_needs).toBeNull();
    expect(data.notes).toBeNull();
    expect(data.withdrawal_reason).toBeNull();
    expect(data.guardian_name).toBeNull();
    expect(data.guardian_email).toBeNull();
    expect(data.guardian_phone).toBeNull();
    expect(data.guardian_relationship).toBeNull();

    expect(data.deleted_at).toBe(now);
    expect(data.updated_at).toBe(now);
  });

  it('keeps the VarChar(100) replacements inside the column limit', async () => {
    const tx = makeTx(1);
    await anonymizeStudentRecords(tx, 'tn1', ['s1'], 'f'.repeat(12), now);
    const { data } = tx.students.updateMany.mock.calls[0][0];

    expect(data.first_name.length).toBeLessThanOrEqual(100);
    expect(data.last_name.length).toBeLessThanOrEqual(100);
  });

  it("uses a permitted chk_students_status value ('withdrawn', not 'erased')", async () => {
    const tx = makeTx(1);
    await anonymizeStudentRecords(tx, 'tn1', ['s1'], 'abc123def456', now);
    const { data } = tx.students.updateMany.mock.calls[0][0];

    expect(data.current_status).toBe('withdrawn');
    expect(data.current_status).not.toBe('erased');
  });

  it('does not carry a date_of_birth sentinel that leaks the birth year', () => {
    expect(ERASED_DATE_OF_BIRTH.toISOString()).toBe(
      '1970-01-01T00:00:00.000Z',
    );
  });
});
