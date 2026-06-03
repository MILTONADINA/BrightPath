/**
 * Grades - query keys
 */

export const gradeKeys = {
    all: ['grades'] as const,
    studentGrades: (studentId: string, termId: string) =>
        [...gradeKeys.all, 'student', studentId, termId] as const,
    classGrades: (classId: string, subjectId: string, assessmentId: string) =>
        [...gradeKeys.all, 'class', classId, subjectId, assessmentId] as const,
    statistics: (classId: string, subjectId: string, assessmentId: string) =>
        [...gradeKeys.all, 'stats', classId, subjectId, assessmentId] as const,
    reportCard: (studentId: string, termId: string) =>
        [...gradeKeys.all, 'report', studentId, termId] as const,
    assessmentGrades: (assessmentId: string) =>
        [...gradeKeys.all, 'assessment', assessmentId] as const,
};

export const assessmentKeys = {
    all: ['assessments'] as const,
    byTerm: (termId?: string) =>
        termId ? [...assessmentKeys.all, termId] : assessmentKeys.all,
    detail: (id: string) => [...assessmentKeys.all, 'detail', id] as const,
    stats: (id: string) => [...assessmentKeys.all, 'stats', id] as const,
};
