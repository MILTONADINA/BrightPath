/**
 * Feature 31 FR-005.b: the cohort is the class. Publishing or superseding a
 * cohort version derives one class and one section of the school inside the
 * publishing transaction, keyed by (cohort_key, academic year). Occupancy stays
 * counted from memberships; no student row is written.
 */
import { Prisma } from '@prisma/client';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { isUniqueViolation } from './academic-version-common.helper';

/** classes.name and class_sections.name are VARCHAR(100); a cohort name may be 120. */
const CLASS_NAME_MAX = 100;

export interface DerivingCohort {
  cohort_key: string;
  calendar_version_id: string;
  name: string;
  level_code: string;
  capacity: number;
}

export async function deriveCohortClass(
  tx: Prisma.TransactionClient,
  tenantId: string,
  organizationId: string,
  cohort: DerivingCohort,
): Promise<void> {
  if ([...cohort.name].length > CLASS_NAME_MAX) {
    throw new DomainException(
      ErrorCode.ACADEMIC_COHORT_CLASS_NAME_TOO_LONG,
      `A cohort name is also the class name, which holds at most ${CLASS_NAME_MAX} characters.`,
      { max_length: CLASS_NAME_MAX },
    );
  }
  const school = { tenant_id: tenantId, organization_id: organizationId };
  const period = await tx.academic_calendar_versions.findFirstOrThrow({
    where: { ...school, id: cohort.calendar_version_id },
    select: { academic_year_id: true },
  });
  // FR-005.b (BM-198): a level of the structure alone may have none.
  const level = await tx.grade_levels.findFirst({
    where: { ...school, code: cohort.level_code, is_active: true },
    select: { id: true },
  });
  const yearId = period.academic_year_id;
  // Read before writing: a refused statement aborts the transaction.
  const year = await tx.academic_years.findFirstOrThrow({
    where: { id: yearId, tenant_id: tenantId },
    select: { name: true },
  });
  const source = cohort.cohort_key;
  if (!level) {
    await refuseIfDerived(tx, school, source, cohort.level_code);
    return;
  }
  const values = {
    name: cohort.name,
    grade_level_id: level.id,
    capacity: cohort.capacity,
    is_active: true,
  };
  await retireOtherYears(tx, school, source, yearId);
  try {
    const classId = await upsertClass(tx, school, source, yearId, values);
    await upsertSection(tx, school, source, yearId, {
      ...values,
      class_id: classId,
    });
  } catch (error) {
    if (!isUniqueViolation(error)) throw error;
    throw nameTaken(cohort.name, year.name);
  }
}

type School = { tenant_id: string; organization_id: string };
interface Values {
  name: string;
  grade_level_id: string;
  capacity: number;
  is_active: boolean;
}

/**
 * BM-198: a cohort that has a class never keeps it stale or loses it as a side
 * effect, so a level without an active grade level cannot replace its level.
 */
async function refuseIfDerived(
  tx: Prisma.TransactionClient,
  school: School,
  source: string,
  levelCode: string,
): Promise<void> {
  const derived = await tx.classes.findFirst({
    where: { ...school, source_cohort_key: source },
    select: { id: true },
  });
  if (!derived) return;
  throw new DomainException(
    ErrorCode.ACADEMIC_COHORT_GRADE_LEVEL_MISSING,
    `Level ${levelCode} has no active grade level. Create it, then supersede this cohort.`,
    { level_code: levelCode },
  );
}

/** A move to another year never re-points the earlier rows: they go inactive. */
async function retireOtherYears(
  tx: Prisma.TransactionClient,
  school: School,
  source: string,
  yearId: string,
): Promise<void> {
  const elsewhere = {
    source_cohort_key: source,
    academic_year_id: { not: yearId },
    is_active: true,
  };
  const retired = { is_active: false, updated_at: new Date() };
  await tx.class_sections.updateMany({
    where: { ...elsewhere, tenant_id: school.tenant_id, classes: school },
    data: retired,
  });
  await tx.classes.updateMany({
    where: { ...elsewhere, ...school },
    data: retired,
  });
}

async function upsertClass(
  tx: Prisma.TransactionClient,
  school: School,
  source: string,
  yearId: string,
  values: Values,
): Promise<string> {
  const key = {
    ...school,
    source_cohort_key: source,
    academic_year_id: yearId,
  };
  const existing = await tx.classes.findFirst({
    where: key,
    select: { id: true },
  });
  if (!existing) {
    const row = await tx.classes.create({
      data: { ...key, ...values },
      select: { id: true },
    });
    return row.id;
  }
  await tx.classes.updateMany({
    where: { ...key, id: existing.id },
    data: { ...values, updated_at: new Date() },
  });
  return existing.id;
}

/** class_sections has no organization_id: its school is its class's school. */
async function upsertSection(
  tx: Prisma.TransactionClient,
  school: School,
  source: string,
  yearId: string,
  values: Values & { class_id: string },
): Promise<void> {
  const key = {
    tenant_id: school.tenant_id,
    source_cohort_key: source,
    academic_year_id: yearId,
  };
  const updated = await tx.class_sections.updateMany({
    where: { ...key, classes: school },
    data: { ...values, updated_at: new Date() },
  });
  if (updated.count === 0) {
    await tx.class_sections.create({ data: { ...key, ...values } });
  }
}

/**
 * The name is unique per tenant and year in both tables, so the holder may be a
 * typed row, another cohort or another school's row. The answer names only the
 * year and the name the caller sent; nothing of the holder is read back.
 */
function nameTaken(name: string, year: string): DomainException {
  return new DomainException(
    ErrorCode.ACADEMIC_COHORT_CLASS_NAME_TAKEN,
    'A class or section named "' +
      name +
      '" already exists in the academic year "' +
      year +
      '".',
    { name, academic_year: year },
  );
}
