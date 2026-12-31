/**
 * Student route definitions.
 * Includes all /student/* routes.
 *
 * Feature 21 FR-005 / X-01 and the P3 matrix rows S-01/S-02 ("Ordered build
 * plan" step 8): no learner journey is in FIRST_SCHOOL_PORTAL_V1 (Q-07 is
 * still open), so this list is filtered through the release profile
 * (release-profile-routes.ts). A release build registers no /student/* route:
 * a role label, a client flag or a cached route can never open one. Development
 * and test builds keep the screens so they stay verifiable against the backend.
 */

import { RouteObject } from 'react-router-dom';
import { lazyWithRetry } from '@/utils/lazyWithRetry';
import { rbacRoute } from './route-helpers';
import { routesInBuild } from './release-profile-routes';

// FR-009: the disabled learner family must not emit StudentServicesPage or its APIs.
function studentRouteTable(): RouteObject[] {
  // Student lazy imports
  const StudentHome = lazyWithRetry(() => import('@/pages/student/StudentHome'), 'StudentHome');
  const StudentGrades = lazyWithRetry(
    () => import('@/pages/student/StudentGrades'),
    'StudentGrades'
  );
  const StudentAttendance = lazyWithRetry(
    () => import('@/pages/student/StudentAttendance'),
    'StudentAttendance'
  );
  const StudentTimetable = lazyWithRetry(
    () => import('@/pages/student/StudentTimetable'),
    'StudentTimetable'
  );
  const StudentMaterials = lazyWithRetry(
    () => import('@/pages/student/StudentMaterials'),
    'StudentMaterials'
  );
  const StudentFees = lazyWithRetry(() => import('@/pages/student/StudentFees'), 'StudentFees');
  const StudentAnnouncements = lazyWithRetry(
    () => import('@/pages/student/StudentAnnouncements'),
    'StudentAnnouncements'
  );

  const StudentStatsDashboard = lazyWithRetry(
    () => import('@/pages/student/StudentStatsDashboard'),
    'StudentStatsDashboard'
  );
  const GuardiansManager = lazyWithRetry(
    () => import('@/pages/student/GuardiansManager'),
    'GuardiansManager'
  );
  const DisciplinaryManager = lazyWithRetry(
    () => import('@/pages/student/DisciplinaryManager'),
    'DisciplinaryManager'
  );
  const StudentServicesPage = lazyWithRetry(
    () => import('@/pages/student/StudentServicesPage'),
    'StudentServicesPage'
  );
  const StudentAssignments = lazyWithRetry(
    () => import('@/pages/student/StudentAssignments'),
    'StudentAssignments'
  );
  const StudentAssignmentDetail = lazyWithRetry(
    () => import('@/pages/student/StudentAssignmentDetail'),
    'StudentAssignmentDetail'
  );
  const QuizNeedsConnectionPage = lazyWithRetry(
    () => import('@/pages/lms/offline/QuizNeedsConnectionPage'),
    'QuizNeedsConnectionPage'
  );
  const TranscriptViewerPage = lazyWithRetry(
    () => import('@/pages/lms/offline/TranscriptViewerPage'),
    'TranscriptViewerPage'
  );

  const StudentThesis = lazyWithRetry(() => import('@/pages/student/StudentThesis'), 'StudentThesis');

  return routesInBuild([
    rbacRoute('/student/home', StudentHome),
    rbacRoute('/student/grades', StudentGrades),
    rbacRoute('/student/attendance', StudentAttendance),
    rbacRoute('/student/timetable', StudentTimetable),
    rbacRoute('/student/materials', StudentMaterials),
    rbacRoute('/student/fees', StudentFees),
    rbacRoute('/student/announcements', StudentAnnouncements),
    rbacRoute('/student/thesis', StudentThesis),
    // FR-009: a runtime routesInBuild filter removes the route but still emits
    // its lazy chunk and SDK. Keep the import inside a statically folded branch.
    ...(import.meta.env.MODE === 'development' || import.meta.env.MODE === 'test'
      ? [
          rbacRoute(
            '/student/counseling',
            lazyWithRetry(
              () => import('@/pages/student/CounselingWelfarePage'),
              'CounselingWelfarePage'
            )
          ),
        ]
      : []),
    rbacRoute('/student/subject-options', lazyWithRetry(
      () => import('@/pages/academic/options/SubjectOptions'), 'SubjectOptions'
    )),
    rbacRoute('/student/stats', StudentStatsDashboard),
    rbacRoute('/student/guardians', GuardiansManager),
    rbacRoute('/student/disciplinary', DisciplinaryManager),
    rbacRoute('/student/services', StudentServicesPage),
    // F-010: register the orphaned student-assignments page family. The list
    // navigates to :assignmentId and the detail's back button returns to the list.
    rbacRoute('/student/assignments', StudentAssignments),
    rbacRoute('/student/assignments/:assignmentId', StudentAssignmentDetail),
    // Feature 69: online-only quiz recovery and the material transcript viewer.
    // Both deny when the id is missing. Offline quizzes and print stay unauthorized.
    rbacRoute('/student/lms/quizzes/:quizId', QuizNeedsConnectionPage),
    rbacRoute('/student/lms/materials/:materialId/transcript', TranscriptViewerPage),
  ]);
}

const STUDENT_IN_BUILD = import.meta.env.MODE === 'development' || import.meta.env.MODE === 'test';

export const studentRoutes: RouteObject[] = STUDENT_IN_BUILD ? studentRouteTable() : [];
