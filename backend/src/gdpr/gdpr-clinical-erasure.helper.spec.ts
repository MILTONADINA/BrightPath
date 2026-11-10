import {
  eraseClinicalRecords,
  GDPR_ERASURE_SETTING,
} from './gdpr-clinical-erasure.helper';

describe('eraseClinicalRecords', () => {
  const makeTx = () => {
    const order: string[] = [];
    const tx = {
      $queryRaw: jest.fn((...args: unknown[]) => {
        order.push('set_config');
        return Promise.resolve(args);
      }),
      student_medical_records: {
        deleteMany: jest.fn(() => {
          order.push('student_medical_records');
          return Promise.resolve({ count: 1 });
        }),
      },
      clinic_visits: {
        deleteMany: jest.fn(() => {
          order.push('clinic_visits');
          return Promise.resolve({ count: 2 });
        }),
      },
      immunization_records: {
        deleteMany: jest.fn(() => {
          order.push('immunization_records');
          return Promise.resolve({ count: 3 });
        }),
      },
    };
    return { tx, order };
  };

  it('sets the transaction-local erasure context before deleting any clinical row', async () => {
    const { tx, order } = makeTx();

    const result = await eraseClinicalRecords(tx as never, 'tn1', ['s1']);

    expect(tx.$queryRaw).toHaveBeenCalledTimes(1);
    const [strings, ...values] = tx.$queryRaw.mock.calls[0] as unknown as [
      string[],
      ...unknown[],
    ];
    const sql = strings.join('?');
    // is_local = true keeps the setting scoped to this transaction only.
    expect(sql).toContain('set_config');
    expect(sql).toMatch(/true\)\s*$/);
    expect(values).toEqual([GDPR_ERASURE_SETTING, 'on']);
    expect(GDPR_ERASURE_SETTING).toBe('app.gdpr_erasure');
    expect(order[0]).toBe('set_config');
    expect(order.slice(1).sort()).toEqual([
      'clinic_visits',
      'immunization_records',
      'student_medical_records',
    ]);
    expect(result).toEqual({
      medicalRecordsErased: 1,
      clinicVisitsErased: 2,
      immunizationRecordsErased: 3,
    });
  });

  it('scopes every delete by tenant and student ids', async () => {
    const { tx } = makeTx();

    await eraseClinicalRecords(tx as never, 'tn1', ['s1', 's2']);

    const where = { student_id: { in: ['s1', 's2'] }, tenant_id: 'tn1' };
    expect(tx.clinic_visits.deleteMany).toHaveBeenCalledWith({ where });
    expect(tx.student_medical_records.deleteMany).toHaveBeenCalledWith({
      where,
    });
    expect(tx.immunization_records.deleteMany).toHaveBeenCalledWith({ where });
  });

  it('does not delete clinic visits when the context cannot be set', async () => {
    const { tx } = makeTx();
    tx.$queryRaw.mockRejectedValueOnce(new Error('connection lost'));

    await expect(
      eraseClinicalRecords(tx as never, 'tn1', ['s1']),
    ).rejects.toThrow('connection lost');
    expect(tx.clinic_visits.deleteMany).not.toHaveBeenCalled();
  });
});
