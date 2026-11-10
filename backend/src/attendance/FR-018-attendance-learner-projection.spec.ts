import {
  ATTENDANCE_ENTRIES_INCLUDE,
  ATTENDANCE_LIST_INCLUDE,
} from './attendance-entries-include';
import { STUDENT_IDENTITY_SELECT } from '../institution/services/student-identity-select';

// Row FR-018 (BP-BLUEPRINT-0049-001; also US-31.5): a learner projection served to
// attendance-purpose reads carries identity fields only, and never a clinical,
// conduct, finance or accommodation payload or a demographic field.

const FORBIDDEN_FIELD_PATTERN =
  /medical|special_needs|accommodation|conduct|disciplin|incident|invoice|payment|fee|balance|date_of_birth|national_id|guardian|address|notes|nationality|counsel/i;

const ALLOWED_IDENTITY_KEYS = [
  'admission_number',
  'first_name',
  'id',
  'last_name',
  'profiles',
];

/** Every property name reachable in a Prisma select/include tree. */
function collectKeys(node: unknown, out: string[] = []): string[] {
  if (node === null || typeof node !== 'object') return out;
  for (const [key, value] of Object.entries(node)) {
    out.push(key);
    collectKeys(value, out);
  }
  return out;
}

describe('FR-018 attendance-purpose learner projection', () => {
  it('projects only identity fields for the identity select used by attendance reads', () => {
    expect(Object.keys(STUDENT_IDENTITY_SELECT).sort()).toEqual(
      ALLOWED_IDENTITY_KEYS,
    );
  });

  it('keeps the list-path student clamp to four identity columns', () => {
    const studentSelect = ATTENDANCE_LIST_INCLUDE.attendance_entries.include
      .students.select as Record<string, unknown>;
    expect(Object.keys(studentSelect).sort()).toEqual([
      'admission_number',
      'first_name',
      'id',
      'last_name',
    ]);
  });

  it('uses the identity select, not the full students row, on the single-record path', () => {
    expect(ATTENDANCE_ENTRIES_INCLUDE.include.students.select).toBe(
      STUDENT_IDENTITY_SELECT,
    );
  });

  it('contains no clinical, conduct, finance, accommodation or demographic field name', () => {
    const keys = [
      ...collectKeys(ATTENDANCE_LIST_INCLUDE),
      ...collectKeys(ATTENDANCE_ENTRIES_INCLUDE),
      ...collectKeys(STUDENT_IDENTITY_SELECT),
    ];
    const leaked = keys.filter((key) => FORBIDDEN_FIELD_PATTERN.test(key));
    expect(leaked).toEqual([]);
  });
});
