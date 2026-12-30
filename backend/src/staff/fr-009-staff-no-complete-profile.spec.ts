import {
  STAFF_DIRECTORY_SCALAR_SELECT,
  STAFF_DIRECTORY_SELECT,
} from './staff-directory-select';
import { updateActiveStaffAtomically } from './staff-atomic-update.helper';
import { StaffByUserService } from './staff-by-user.service';

/**
 * Feature 17 FR-009 (BP-EMPLOYMENT-DATA-PURPOSE-001): contact, identity,
 * safeguarding, qualifications, health, conduct, performance, leave, time,
 * compensation, bank/tax and payroll data are separate purpose partitions;
 * no single live /staff endpoint, export, search index or JSON column returns
 * a "complete staff profile".
 */

const PARTITION_COLUMNS: Record<string, string[]> = {
  contact: [
    'phone',
    'phone_secondary',
    'address',
    'emergency_contact_name',
    'emergency_contact_phone',
  ],
  identity: ['national_id', 'date_of_birth', 'gender'],
  qualifications: ['qualifications', 'tsc_number'],
  compensation: ['salary'],
  bank_tax: [
    'bank_name',
    'bank_account_number',
    'bank_branch',
    'tax_pin',
    'nssf_number',
    'nhif_number',
  ],
  employment_terms: [
    'hire_date',
    'probation_end_date',
    'contract_end_date',
    'termination_reason',
  ],
};

describe('FR-009 no complete staff profile from the live staff module', () => {
  it.each(Object.entries(PARTITION_COLUMNS))(
    'the directory projection spans no %s partition column',
    (_partition, columns) => {
      const select = STAFF_DIRECTORY_SELECT as Record<string, unknown>;
      expect(Array.from(columns).length).toBeGreaterThan(0);
      for (const column of columns) expect(select[column]).toBeUndefined();
    },
  );

  it('selects no JSON column that could bundle partitions', () => {
    expect(
      (STAFF_DIRECTORY_SELECT as Record<string, unknown>).qualifications,
    ).toBeUndefined();
    expect(
      (STAFF_DIRECTORY_SELECT.profiles.select as Record<string, unknown>)
        .consents,
    ).toBeUndefined();
  });

  it('PATCH returns the minimized scalar projection, not the updated row', async () => {
    const updateManyAndReturn = jest
      .fn()
      .mockResolvedValue([{ id: 's-1', organization_id: 'org-1' }]);
    const create = jest.fn().mockResolvedValue({});
    const tx = { staff: { updateManyAndReturn }, audit_logs: { create } };
    const prisma = { $transaction: jest.fn((fn) => fn(tx)) };
    await updateActiveStaffAtomically(
      prisma as never,
      's-1',
      't-1',
      { tenantWide: true, organizationIds: [] },
      { updated_at: new Date() },
    );
    expect(updateManyAndReturn.mock.calls[0][0].select).toBe(
      STAFF_DIRECTORY_SCALAR_SELECT,
    );
  });

  it('self lookup no longer returns employment-terms columns', async () => {
    const findFirst = jest.fn().mockResolvedValue(null);
    await new StaffByUserService({
      staff: { findFirst },
    } as never).findByUserId('u', 't');
    const select = findFirst.mock.calls[0][0].select as Record<string, unknown>;
    for (const column of [
      'employee_type',
      'designation',
      'department',
      'employment_status',
      'hire_date',
    ]) {
      expect(select[column]).toBeUndefined();
    }
  });
});
