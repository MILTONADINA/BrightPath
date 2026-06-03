/**
 * Teacher Dashboard Hooks (barrel)
 *
 * React Query hooks for teacher-facing pages
 */

export {
  useStaffRecord,
  useTeacherClasses,
  useTeacherClassSubjects,
  useTeacherTodayTimetable,
  useTeacherStats,
  useLMSStats,
  useTeacherAssignments,
  useClassEnrollments,
  useClassGrades,
  useCurrentTerm,
  useTeacherMaterials,
  useRecentAssignments,
  useRecentSubmissions,
  useTeacherStudents,
  useTeacherMessages,
  useHomeworkAssignments,
  useTeacherClassesFromTimetable,
  useStudentCountForClasses,
} from './basics';
export type {
  TeacherClass,
  TeacherTimetableEntry,
  TeacherAssignment,
  TeacherMaterial,
  TeacherStats,
  LMSStats,
  ClassEnrollment,
  GradeRecord,
  TeacherClassFromTimetable,
} from './basics';

export {
  useTeacherClassesWithDetails,
  useClassRoster,
  useTeacherSubjectsFromTimetable,
  useTeacherMaterialsWithCourses,
  useLMSDashboardStats,
  useLMSRecentAssignments,
  useLMSForumActivity,
} from './classes-pages';
export type {
  TeacherClassWithDetails,
  ClassRosterStudent,
  TeacherCourse,
  TeacherMaterialItem,
  LMSDashboardStats,
  LMSAssignment,
  LMSForumActivity,
} from './classes-pages';

export {
  useTeacherClassSubjectCombos,
  useTeacherClassPerformance,
  useTeacherAssignmentStats,
  useTeacherClassesAndSubjects,
  useCurrentTermBySchool,
  useTeacherAssessmentsList,
  useTeacherCourses,
  useTerms,
  useTermAssessments,
  useGradeStatus,
  useClassStudentCount,
  useCATs,
} from './analytics-assessments';
export type {
  TeacherClassSubjectCombo,
  ClassPerformanceData,
  TeacherAssignmentStats,
  TeacherClassesAndSubjects,
  TeacherAssessmentItem,
  TeacherCourseWithClasses,
  TermItem,
  TermAssessment,
} from './analytics-assessments';

export {
  useAssessmentDetail,
  useGradeRoster,
  useSaveGrades,
  useClassParents,
  useAllParents,
  useNotificationHistory,
} from './grades-messages';
export type {
  AssessmentDetail,
  GradeRosterData,
  SaveGradeEntry,
  ParentProfile,
  NotificationHistoryItem,
} from './grades-messages';

export {
  useDeleteCourseMaterial,
  useUploadCourseMaterial,
  useCreateTeacherAssessment,
  useDeleteTeacherAssessment,
  useCreateHomeworkAssignment,
} from './mutations';
export type {
  DeleteMaterialParams,
  UploadMaterialParams,
  UploadMaterialResult,
  CreateAssessmentParams,
} from './mutations';
