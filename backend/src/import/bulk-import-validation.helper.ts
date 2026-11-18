import { plainToInstance } from 'class-transformer';
import { validateSync, type ValidationError } from 'class-validator';
import { CreateStaffDto } from '../staff/dto/create-staff.dto';
import { ImportStudentRowDto } from '../students/dto/import-student-row.dto';
import type { BulkImportRequestDto } from './dto/bulk-import.dto';
import type {
  BulkImportIssue,
  BulkImportValidationResult,
  PreparedBulkImportRow,
} from './bulk-import.types';

const REQUIRED = {
  students: ['full_name', 'admission_number', 'date_of_birth', 'gender'],
  staff: ['full_name', 'role', 'email', 'date_of_birth', 'gender', 'phone'],
} as const;
/**
 * Accepts exactly what `/^[^\s@]+@[^\s@]+\.[^\s@]+$/` accepts, in linear time
 * (SEC-F21, CWE-1333). In that form the domain class also matches `.`, so a
 * long dotted value with no match backtracks quadratically. Here the domain's
 * first character is any non-space, non-`@` character and `[^\s@.]*` stops at
 * the first dot after it, so only one split is ever tried.
 */
export const BULK_IMPORT_EMAIL = /^[^\s@]+@[^\s@][^\s@.]*\.[^\s@]+$/;
const VALID = {
  students: new Set([
    'full_name',
    'first_name',
    'last_name',
    'middle_name',
    'preferred_name',
    'admission_number',
    'date_of_birth',
    'gender',
    'class_id',
    'class_section_id',
    'academic_year_id',
    'enrollment_date',
    'guardian_name',
    'guardian_title',
    'guardian_first_name',
    'guardian_last_name',
    'guardian_phone',
    'guardian_phone_secondary',
    'guardian_email',
    'guardian_address',
    'guardian_occupation',
    'guardian_employer',
    'guardian_relationship',
    'parent_email',
    'parent_phone',
    'nationality',
    'national_id',
    'special_needs',
    'blood_group',
    'genotype',
    'known_allergies',
    'current_medications',
    'medical_conditions',
    'disabilities',
    'insurance_provider',
    'insurance_policy_number',
    'emergency_medical_contact',
    'special_dietary_requirements',
  ]),
  staff: new Set([
    'full_name',
    'first_name',
    'last_name',
    'email',
    'phone',
    'role',
    'department',
    'department_name',
    'employee_id',
    'staff_number',
    'employee_type',
    'designation',
    'hire_date',
    'date_of_birth',
    'gender',
  ]),
} as const;
const UNSUPPORTED_STUDENT = new Set(['email', 'phone', 'address']);
const STRICT_DATE = /^(\d{4})-(\d{2})-(\d{2})$/;
const ERROR_SAMPLE = 50;
const WARNING_SAMPLE = 20;

const text = (value: unknown): string | null =>
  typeof value === 'string' && value.trim() ? value.trim() : null;
const present = (value: unknown): boolean => {
  if (typeof value === 'string') return value.trim() !== '';
  return typeof value === 'number' || typeof value === 'boolean';
};

function strictDate(value: unknown): string | null {
  const candidate = text(value);
  const match = candidate && STRICT_DATE.exec(candidate);
  if (!candidate || !match) return null;
  const parsed = new Date(0);
  // setUTCFullYear, not Date.UTC: Date.UTC maps years 0-99 to 1900-1999.
  parsed.setUTCFullYear(+match[1], +match[2] - 1, +match[3]);
  return +match[1] >= 1 &&
    parsed.getUTCFullYear() === +match[1] &&
    parsed.getUTCMonth() === +match[2] - 1 &&
    parsed.getUTCDate() === +match[3]
    ? candidate
    : null;
}

function names(row: Record<string, unknown>) {
  const first = text(row.first_name);
  const last = text(row.last_name);
  if (first || last) return { firstName: first, lastName: last ?? '' };
  const parts = (text(row.full_name) ?? '').split(/\s+/).filter(Boolean);
  return { firstName: parts.shift() ?? null, lastName: parts.join(' ') };
}

function dtoIssues(errors: ValidationError[], row: number): BulkImportIssue[] {
  return errors.flatMap((error) =>
    Object.values(error.constraints ?? {}).map((message) => ({
      row,
      field: error.property,
      message,
    })),
  );
}

function preparedRow(
  dto: BulkImportRequestDto,
  row: Record<string, unknown>,
  sourceRow: number,
  tenantDay: string,
): { prepared?: PreparedBulkImportRow; errors: BulkImportIssue[] } {
  if (dto.entityType === 'students') {
    const name = names(row);
    const guardian = names({ full_name: row.guardian_name });
    const optionalFields = [
      'middle_name',
      'preferred_name',
      'nationality',
      'national_id',
      'special_needs',
      'guardian_title',
      'guardian_phone_secondary',
      'guardian_address',
      'guardian_occupation',
      'guardian_employer',
      'blood_group',
      'genotype',
      'known_allergies',
      'current_medications',
      'medical_conditions',
      'disabilities',
      'insurance_provider',
      'insurance_policy_number',
      'emergency_medical_contact',
      'special_dietary_requirements',
      'academic_year_id',
    ] as const;
    const optional = Object.fromEntries(
      optionalFields.flatMap((field) => {
        const value = text(row[field]);
        return value ? [[field, value]] : [];
      }),
    );
    const value = plainToInstance(ImportStudentRowDto, {
      ...optional,
      first_name: name.firstName ?? '',
      last_name: name.lastName,
      admission_number: text(row.admission_number) ?? '',
      date_of_birth: text(row.date_of_birth) ?? '',
      gender: text(row.gender) ?? '',
      enrollment_date: text(row.enrollment_date) ?? tenantDay,
      organization_id: dto.organizationId,
      ...((text(row.guardian_first_name) ?? guardian.firstName)
        ? {
            guardian_first_name:
              text(row.guardian_first_name) ?? guardian.firstName,
            guardian_last_name:
              text(row.guardian_last_name) ||
              guardian.lastName ||
              text(row.guardian_first_name) ||
              guardian.firstName,
          }
        : {}),
      ...((text(row.guardian_phone) ?? text(row.parent_phone))
        ? { guardian_phone: text(row.guardian_phone) ?? text(row.parent_phone) }
        : {}),
      ...((text(row.guardian_email) ?? text(row.parent_email))
        ? { guardian_email: text(row.guardian_email) ?? text(row.parent_email) }
        : {}),
      ...(text(row.guardian_relationship)
        ? { guardian_relationship: text(row.guardian_relationship) }
        : {}),
      ...((text(row.class_section_id) ?? text(row.class_id))
        ? {
            class_section_id: text(row.class_section_id) ?? text(row.class_id),
          }
        : {}),
    });
    const errors = dtoIssues(validateSync(value), sourceRow);
    return errors.length
      ? { errors }
      : { prepared: { sourceRow, data: value }, errors };
  }
  const name = names(row);
  const value = plainToInstance(CreateStaffDto, {
    fullName:
      text(row.full_name) ??
      [name.firstName, name.lastName].filter(Boolean).join(' '),
    email: text(row.email) ?? '',
    role: text(row.role) ?? '',
    organizationId: dto.organizationId,
    phone: text(row.phone) ?? '',
    staffNumber: text(row.staff_number) ?? text(row.employee_id) ?? undefined,
    hireDate: text(row.hire_date) ?? tenantDay,
    designation: text(row.designation) ?? text(row.role) ?? undefined,
    department: text(row.department_name) ?? text(row.department) ?? undefined,
    employeeType:
      text(row.employee_type) === 'permanent'
        ? 'full_time'
        : (text(row.employee_type) ?? 'full_time'),
    dateOfBirth: text(row.date_of_birth) ?? '',
    gender: text(row.gender) ?? '',
  });
  const errors = dtoIssues(validateSync(value), sourceRow);
  return errors.length
    ? { errors }
    : { prepared: { sourceRow, data: value }, errors };
}

export function validateAndPrepareBulkImport(
  dto: BulkImportRequestDto,
  tenantDay: string,
): { result: BulkImportValidationResult; prepared: PreparedBulkImportRow[] } {
  const errors: BulkImportIssue[] = [];
  const warnings: BulkImportIssue[] = [];
  const duplicates: Array<{ row: number; type: string; key: string }> = [];
  const invalid = new Set<number>();
  const prepared: PreparedBulkImportRow[] = [];
  const emailRows = new Map<string, number[]>();
  dto.rows.forEach((row, index) => {
    const sourceRow = index + 2;
    const fail = (issue: BulkImportIssue) => {
      errors.push(issue);
      invalid.add(index);
    };
    for (const field of REQUIRED[dto.entityType]) {
      if (!present(row[field]))
        fail({
          row: sourceRow,
          field,
          message: `Required field "${field}" is missing or empty`,
        });
    }
    if (
      present(row.email) &&
      !BULK_IMPORT_EMAIL.test(String(row.email).trim())
    ) {
      fail({
        row: sourceRow,
        field: 'email',
        message: 'Invalid email format',
        value: row.email,
      });
    }
    if (present(row.phone) && !/^[\d\s+()-]{7,20}$/.test(String(row.phone))) {
      warnings.push({
        row: sourceRow,
        field: 'phone',
        message: 'Phone format may be incorrect',
        value: row.phone,
      });
    }
    const dob = present(row.date_of_birth)
      ? strictDate(row.date_of_birth)
      : null;
    if (present(row.date_of_birth) && !dob)
      fail({
        row: sourceRow,
        field: 'date_of_birth',
        message: 'Invalid date format (use YYYY-MM-DD)',
        value: row.date_of_birth,
      });
    else if (dob && dob > tenantDay)
      fail({
        row: sourceRow,
        field: 'date_of_birth',
        message: 'Date of birth cannot be in the future',
        value: row.date_of_birth,
      });
    const optionalDate =
      dto.entityType === 'staff' ? 'hire_date' : 'enrollment_date';
    if (present(row[optionalDate]) && !strictDate(row[optionalDate])) {
      fail({
        row: sourceRow,
        field: optionalDate,
        message: `Invalid date format for ${optionalDate} (use YYYY-MM-DD)`,
        value: row[optionalDate],
      });
    }
    for (const field of Object.keys(row)) {
      if (dto.entityType === 'students' && UNSUPPORTED_STUDENT.has(field)) {
        fail({
          row: sourceRow,
          field,
          message: `Field "${field}" is not supported by student import`,
        });
      } else if (!VALID[dto.entityType].has(field)) {
        warnings.push({
          row: sourceRow,
          field,
          message: 'Unknown field will be ignored',
        });
      }
    }
    if (dto.entityType === 'staff' && present(row.email)) {
      const email = String(row.email).trim().toLowerCase();
      emailRows.set(email, [...(emailRows.get(email) ?? []), index]);
    }
    const canonical = preparedRow(dto, row, sourceRow, tenantDay);
    canonical.errors.forEach(fail);
    if (canonical.prepared) prepared[index] = canonical.prepared;
  });
  for (const [key, indexes] of emailRows) {
    if (indexes.length < 2) continue;
    indexes.forEach((index) => {
      invalid.add(index);
      errors.push({
        row: index + 2,
        field: 'email',
        message: `Duplicate import identity: ${key}`,
        value: key,
      });
      duplicates.push({ row: index + 2, type: 'email', key });
    });
  }
  const errorsTotal = errors.length;
  const warningsTotal = warnings.length;
  const validRows = dto.rows.length - invalid.size;
  return {
    prepared: invalid.size ? [] : prepared,
    result: {
      valid: invalid.size === 0,
      totalRows: dto.rows.length,
      validRows,
      invalidRows: invalid.size,
      errors: errors.slice(0, ERROR_SAMPLE),
      duplicates,
      warnings: warnings.slice(0, WARNING_SAMPLE),
      errorsTotal,
      warningsTotal,
      errorsTruncated: errorsTotal > ERROR_SAMPLE,
      warningsTruncated: warningsTotal > WARNING_SAMPLE,
    },
  };
}
