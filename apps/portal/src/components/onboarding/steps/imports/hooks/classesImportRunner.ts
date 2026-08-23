/**
 * Classes import runner — per-row class creation against routed backend
 * endpoints. Extracted from useClassesImport to keep the hook under the portal
 * file-size limit (god-file guard) and to make the import loop unit-testable.
 */
import {
  getProgramForClass,
  checkDuplicateClassName,
  getAcademicYearByName,
  getTeacherByEmail,
  createClassSection,
} from "@/lib/api/classes-import";
import type { ParsedClass, ImportResult } from "./classesImportTypes";

export interface ClassImportProfile {
  tenant_id: string;
  school_id?: string | null;
  organization_id?: string | null;
}

/**
 * Process a single parsed class row: resolve the grade level + academic year
 * (and optional teacher), guard duplicates, then create the class. Pushes any
 * failure onto `result.errors` and returns without throwing so the batch
 * continues.
 */
export async function importClassRow(
  classData: ParsedClass,
  profile: ClassImportProfile,
  result: ImportResult
): Promise<void> {
  const programResult = await getProgramForClass(
    classData.program,
    profile.organization_id ?? profile.school_id ?? null
  );
  if (!programResult) {
    result.errors.push({
      row: classData.row,
      field: "program",
      message: "Program not found",
      value: classData.program,
    });
    result.failed++;
    return;
  }

  const existingClass = await checkDuplicateClassName(
    classData.name,
    programResult.id
  );
  if (existingClass) {
    result.errors.push({
      row: classData.row,
      field: "name",
      message: "Duplicate class name",
      value: classData.name,
    });
    result.failed++;
    return;
  }

  let academicYearId: string | null = null;
  if (classData.academic_year) {
    const yearData = await getAcademicYearByName(
      classData.academic_year,
      profile.tenant_id
    );
    academicYearId = yearData?.id || null;
  }
  // The backend requires an academic year + organization for a class.
  if (!academicYearId) {
    result.errors.push({
      row: classData.row,
      field: "academic_year",
      message: classData.academic_year
        ? "Academic year not found"
        : "Academic year is required",
      value: classData.academic_year,
    });
    result.failed++;
    return;
  }
  if (!profile.organization_id) {
    result.errors.push({
      row: classData.row,
      field: "import",
      message: "No organization found for your account",
    });
    result.failed++;
    return;
  }

  let classTeacherId: string | null = null;
  if (classData.class_teacher_email && classData.class_teacher_email.trim()) {
    const teacherData = await getTeacherByEmail(
      classData.class_teacher_email,
      profile.tenant_id
    );
    classTeacherId = teacherData?.id || null;
  }

  await createClassSection({
    name: classData.name,
    program_id: programResult.id,
    organization_id: profile.organization_id,
    academic_year_id: academicYearId,
    capacity: classData.capacity ? Number(classData.capacity) : null,
    class_teacher_id: classTeacherId,
  });

  result.successful++;
}
