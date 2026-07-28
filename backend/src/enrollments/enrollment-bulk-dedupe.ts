type EnrollmentNaturalKey = {
  student_id: string;
  academic_year_id: string;
};

/**
 * Collapse repeated rows before capacity is counted.
 *
 * createMany(skipDuplicates) removes a repeated natural key at write time, but
 * the capacity guard runs first. Counting the same requested enrolment twice
 * makes a section with one free seat reject a batch that would insert one row.
 */
export function dedupeBulkEnrollmentRows<T extends EnrollmentNaturalKey>(
  rows: T[],
): T[] {
  const seen = new Set<string>();
  return rows.filter((row) => {
    const key = `${row.student_id}:${row.academic_year_id}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}
