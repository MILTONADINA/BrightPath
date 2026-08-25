/**
 * Academic Data Hooks (barrel)
 */

export type { AcademicYear, Program, Term } from "./types";

export {
  useAcademicYears,
  useCreateAcademicYear,
  useUpdateAcademicYear,
  useDeleteAcademicYear,
} from "./academic-years";

export {
  useTerms,
  useCreateTerm,
  useUpdateTerm,
  useDeleteTerm,
} from "./terms";

export {
  usePrograms,
  useCreateProgram,
  useUpdateProgram,
  useDeleteProgram,
} from "./programs";

export {
  useClassSections,
  useCreateClassSection,
  useUpdateClassSection,
  useDeleteClassSection,
} from "./class-sections";

export {
  useCourses,
  useCoursePage,
  useCourseCount,
  useCreateCourse,
  useUpdateCourse,
  useDeleteCourse,
} from "./courses";
