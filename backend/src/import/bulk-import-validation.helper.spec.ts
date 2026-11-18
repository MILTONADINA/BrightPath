import { validateAndPrepareBulkImport } from './bulk-import-validation.helper';
import {
  bindStaffV1ProfileSource,
  STAFF_ACCOUNT_DATA_CLASS,
  STAFF_FIELD_PROPERTIES,
} from '../staff/staff-v1-data-class.helper';

/**
 * Feature 17 FR-017: staff rows are CreateStaffDto bodies, so the active
 * release profile's staff data class decides which columns are admissible.
 * The HR-field cases below run under a signed profile admitting every staff
 * field; the V1 cases run on the fail-closed core floor (no profile).
 */
const bindFullStaffProfile = () =>
  bindStaffV1ProfileSource(() => ({
    signed: true,
    dataClasses: [
      {
        data_class: STAFF_ACCOUNT_DATA_CLASS,
        admitted_fields: Object.keys(STAFF_FIELD_PROPERTIES),
      },
    ],
  }));

const organizationId = '11111111-1111-4111-8111-111111111111';
const student = {
  full_name: 'Amina Yusuf',
  admission_number: 'STU-1',
  date_of_birth: '2012-03-04',
  gender: 'female',
};
const staff = {
  full_name: 'Teacher One',
  role: 'teacher',
  email: 'teacher@school.test',
  phone: '+254700000001',
  date_of_birth: '1990-01-01',
  gender: 'female',
};

describe('validateAndPrepareBulkImport', () => {
  beforeEach(bindFullStaffProfile);
  afterEach(() => bindStaffV1ProfileSource(null));

  it.each([
    '03/04/2012',
    '2012-3-04',
    '2012-13-01',
    '2012-00-01',
    '2026-09-05',
  ])(
    'rejects a non-canonical, impossible or future birth date: %s',
    (date_of_birth) => {
      const { result, prepared } = validateAndPrepareBulkImport(
        {
          entityType: 'students',
          organizationId,
          rows: [{ ...student, date_of_birth }],
        },
        '2026-09-04',
      );
      expect(result).toMatchObject({ valid: false, invalidRows: 1 });
      expect(result.errors).toContainEqual(
        expect.objectContaining({ row: 2, field: 'date_of_birth' }),
      );
      expect(prepared).toEqual([]);
    },
  );

  it.each(['students', 'staff'] as const)(
    'rejects impossible optional calendar dates for %s before effects',
    (entityType) => {
      const field = entityType === 'staff' ? 'hire_date' : 'enrollment_date';
      const row = entityType === 'staff' ? staff : student;
      const { result, prepared } = validateAndPrepareBulkImport(
        {
          entityType,
          organizationId,
          rows: [{ ...row, [field]: '2026-02-30' }],
        },
        '2026-09-04',
      );
      expect(result.valid).toBe(false);
      expect(result.errors).toContainEqual(
        expect.objectContaining({ row: 2, field }),
      );
      expect(prepared).toEqual([]);
    },
  );

  it.each(['email', 'phone', 'address'])(
    'rejects unsupported student field %s rather than silently dropping it',
    (field) => {
      const { result, prepared } = validateAndPrepareBulkImport(
        {
          entityType: 'students',
          organizationId,
          rows: [{ ...student, [field]: 'unsupported' }],
        },
        '2026-09-04',
      );
      expect(result.valid).toBe(false);
      expect(result.errors).toContainEqual({
        row: 2,
        field,
        message: `Field "${field}" is not supported by student import`,
      });
      expect(prepared).toEqual([]);
    },
  );

  it('retains truthful warning totals and does not persist ignored CSV columns', () => {
    const rows = Array.from({ length: 25 }, (_, index) => ({
      ...staff,
      email: `teacher${index}@school.test`,
      phone: 'uncertain',
      extra_column: 'not imported',
    }));
    const { result, prepared } = validateAndPrepareBulkImport(
      { entityType: 'staff', organizationId, rows },
      '2026-09-04',
    );
    expect(result).toMatchObject({
      valid: true,
      validRows: 25,
      warningsTotal: 50,
      warningsTruncated: true,
    });
    expect(result.warnings).toHaveLength(20);
    expect(result.warnings[0]).toMatchObject({ row: 2, field: 'phone' });
    expect(result.warnings[1]).toMatchObject({ row: 2, field: 'extra_column' });
    expect(prepared).toHaveLength(25);
    for (const row of prepared)
      expect(row.data).not.toHaveProperty('extra_column');
  });

  it('rejects invalid staff email and never offers a partially valid batch for execution', () => {
    const { result, prepared } = validateAndPrepareBulkImport(
      {
        entityType: 'staff',
        organizationId,
        rows: [staff, { ...staff, email: 'invalid' }],
      },
      '2026-09-04',
    );
    expect(result).toMatchObject({
      valid: false,
      validRows: 1,
      invalidRows: 1,
    });
    expect(result.errors).toContainEqual(
      expect.objectContaining({
        row: 3,
        field: 'email',
        message: 'Invalid email format',
      }),
    );
    expect(prepared).toEqual([]);
  });

  it('preserves explicit names, a valid leap day, and the unique staff identity', () => {
    const normalized = validateAndPrepareBulkImport(
      {
        entityType: 'students',
        organizationId,
        rows: [
          {
            ...student,
            first_name: ' Amina ',
            last_name: ' Yusuf ',
            date_of_birth: '2012-02-29',
          },
        ],
      },
      '2026-09-04',
    );
    expect(normalized.result.valid).toBe(true);
    expect(normalized.prepared[0].data).toMatchObject({
      first_name: 'Amina',
      last_name: 'Yusuf',
      date_of_birth: '2012-02-29',
    });
    const unique = validateAndPrepareBulkImport(
      {
        entityType: 'staff',
        organizationId,
        rows: [
          {
            ...staff,
            employee_type: 'permanent',
            employee_id: 'STAFF-1',
            department_name: 'Science',
          },
        ],
      },
      '2026-09-04',
    );
    expect(unique.result).toMatchObject({ valid: true, duplicates: [] });
    expect(unique.prepared[0].data).toMatchObject({
      employeeType: 'full_time',
      staffNumber: 'STAFF-1',
      department: 'Science',
      hireDate: '2026-09-04',
    });
  });

  it('normalizes a valid student once while preserving spreadsheet identity', () => {
    const result = validateAndPrepareBulkImport(
      {
        entityType: 'students',
        organizationId,
        rows: [
          {
            full_name: 'Amina Yusuf',
            admission_number: 'STU-1',
            date_of_birth: '2012-03-04',
            gender: 'female',
            guardian_name: 'Fatima Yusuf',
          },
        ],
      },
      '2026-09-04',
    );

    expect(result.result).toMatchObject({
      valid: true,
      totalRows: 1,
      validRows: 1,
      invalidRows: 0,
    });
    expect(result.prepared).toEqual([
      {
        sourceRow: 2,
        data: expect.objectContaining({
          first_name: 'Amina',
          last_name: 'Yusuf',
          admission_number: 'STU-1',
          organization_id: organizationId,
          enrollment_date: '2026-09-04',
          guardian_first_name: 'Fatima',
        }),
      },
    ]);
  });

  it('rejects invalid dates and returns a bounded, truthful diagnostic total', () => {
    const rows = Array.from({ length: 20 }, () => ({
      full_name: '',
      admission_number: '',
      date_of_birth: '2026-02-30',
      gender: '',
    }));
    const { result, prepared } = validateAndPrepareBulkImport(
      {
        entityType: 'students',
        organizationId,
        rows,
      },
      '2026-09-04',
    );

    expect(result.valid).toBe(false);
    expect(result.invalidRows).toBe(20);
    expect(result.errors).toHaveLength(50);
    expect(result.errorsTotal).toBeGreaterThan(50);
    expect(result.errorsTruncated).toBe(true);
    expect(prepared).toEqual([]);
  });

  it('marks every duplicate staff email by stable source row', () => {
    const base = {
      full_name: 'Teacher One',
      role: 'teacher',
      email: 'Teach@School.test',
      phone: '+254700000001',
      date_of_birth: '1990-01-01',
      gender: 'female',
    };
    const { result } = validateAndPrepareBulkImport(
      {
        entityType: 'staff',
        organizationId,
        rows: [base, { ...base, full_name: 'Teacher Two' }],
      },
      '2026-09-04',
    );

    expect(result.duplicates).toEqual([
      { row: 2, type: 'email', key: 'teach@school.test' },
      { row: 3, type: 'email', key: 'teach@school.test' },
    ]);
    expect(result.invalidRows).toBe(2);
  });

  it('preserves the complete dependent-effect intent in the prepared student row', () => {
    const { result, prepared } = validateAndPrepareBulkImport(
      {
        entityType: 'students',
        organizationId,
        rows: [
          {
            full_name: 'Amina Yusuf',
            admission_number: 'STU-9',
            date_of_birth: '2012-03-04',
            gender: 'female',
            guardian_name: 'Fatima Yusuf',
            guardian_phone: '+254700000001',
            class_section_id: '22222222-2222-4222-8222-222222222222',
            academic_year_id: '33333333-3333-4333-8333-333333333333',
            medical_conditions: 'Asthma',
            special_dietary_requirements: 'No peanuts',
          },
        ],
      },
      '2026-09-04',
    );

    expect(result.valid).toBe(true);
    expect(prepared[0].data).toMatchObject({
      guardian_first_name: 'Fatima',
      guardian_phone: '+254700000001',
      class_section_id: '22222222-2222-4222-8222-222222222222',
      academic_year_id: '33333333-3333-4333-8333-333333333333',
      medical_conditions: 'Asthma',
      special_dietary_requirements: 'No peanuts',
    });
  });
});

describe('validateAndPrepareBulkImport under the V1 staff data class (FR-017)', () => {
  beforeEach(() => bindStaffV1ProfileSource(null));

  it('rejects a supplied excluded column instead of silently dropping it', () => {
    const { result, prepared } = validateAndPrepareBulkImport(
      { entityType: 'staff', organizationId, rows: [staff] },
      '2026-09-04',
    );
    expect(result).toMatchObject({ valid: false, invalidRows: 1 });
    expect(result.errors).toContainEqual(
      expect.objectContaining({
        row: 2,
        field: '__staffV1DataClass',
        message:
          'Fields not collected under the active release profile: dateOfBirth, designation, employeeType, gender, hireDate, phone',
      }),
    );
    expect(prepared).toEqual([]);
  });
});
