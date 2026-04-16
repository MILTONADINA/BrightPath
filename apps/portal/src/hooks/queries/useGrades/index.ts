/**
 * Grades and Assessments hooks (barrel)
 */

export { gradeKeys, assessmentKeys } from './keys';

export {
    useStudentGrades,
    useClassGrades,
    useGradeStatistics,
    useReportCard,
    useAssessmentGrades,
} from './grade-queries';

export {
    useAssessments,
    useGrades,
    useAssessment,
    useAssessmentStats,
} from './assessment-queries';

export {
    useEnterGrade,
    useBulkEnterGrades,
    useUpdateGrade,
    useUpsertGrade,
    useBulkUpsertGrades,
    useVerifyGrade,
    useDeleteGrade,
} from './grade-mutations';

export {
    useCreateAssessment,
    useUpdateAssessment,
    useUpdateAssessmentStatus,
    useDeleteAssessment,
} from './assessment-mutations';
