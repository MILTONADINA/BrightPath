import { expect, type Page } from '@playwright/test';

/**
 * Helpers of full-lms.spec.ts (P7 #48: LMS browser journeys).
 *
 * The routes below are the portal's own LMS routes (src/routes/*.routes.tsx).
 * Whether a role is OFFERED one is decided by the role capability data
 * (src/hooks/useCapabilities/roles-*.ts), deny by default; the backend stays the
 * authority for every read and write.
 */
export const LMS_ROUTES = {
  dashboard: '/teacher/lms',
  assignments: '/teacher/assignments',
  newAssignment: '/teacher/assignments/new',
  materials: '/teacher/materials',
  liveLessons: '/teacher/lms/live-lessons',
  analytics: '/teacher/analytics',
  assessments: '/teacher/assessments',
  adminVideoProfile: '/admin/integrations/video',
  adminAnalytics: '/analytics/advanced',
  // No role capability grants these (hooks/useCapabilities/roles-*.ts): deny by default.
  forums: '/lms/forums',
  lmsAssignments: '/lms/assignments',
  quizKeys: '/lms/quiz-keys',
  studentAssignments: '/student/assignments',
  studentQuiz: '/student/lms/quizzes/not-a-seeded-quiz',
  studentTranscript: '/student/lms/materials/not-a-seeded-material/transcript',
} as const;

/** The pathname without a trailing slash. */
function pathOf(page: Page): string {
  return new URL(page.url()).pathname.replace(/\/$/, '') || '/';
}

/**
 * Opens a route the signed-in role is not offered and asserts the portal turned the visit away
 * (the path changed) and rendered none of the screen's headings. A redirect is the deny-by-default
 * presentation; it proves nothing about the backend, which the screen's own reads would still face.
 */
export async function expectRouteDeniedByDefault(
  page: Page,
  path: string,
  forbiddenHeading: RegExp
): Promise<void> {
  await page.goto(path, { waitUntil: 'domcontentloaded' });
  await expect
    .poll(() => pathOf(page), {
      message: `Expected the portal to turn this role away from ${path}; staying means the screen was served.`,
      timeout: 15_000,
    })
    .not.toBe(path.replace(/\/$/, ''));
  await expect(page.getByRole('heading', { name: forbiddenHeading })).toHaveCount(0);
}
