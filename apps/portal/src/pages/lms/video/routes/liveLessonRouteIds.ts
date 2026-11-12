/**
 * Feature 72 FR-002 / FR-004 route helpers (non-component exports live in this
 * .ts file so the route pages satisfy react-refresh).
 *
 * The ids read from the URL are only ever passed to NestJS, which authorizes
 * every request against the caller's current tenant, school and teaching
 * assignment. A malformed id never reaches the network: it gets the same
 * neutral "not available" state as a lesson that does not exist or that the
 * caller may not see, so the screen never leaks existence.
 */

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function isUuid(value: string | undefined): value is string {
  return typeof value === "string" && UUID_PATTERN.test(value);
}

/** Teacher-only route paths (all under the /teacher/lms capability root). */
export const LIVE_LESSON_ROUTES = {
  list: "/teacher/lms/live-lessons",
  schedule: "/teacher/lms/live-lessons/schedule/:classId/:subjectId",
  join: "/teacher/lms/live-lessons/:lessonId/join",
  recording: "/teacher/lms/live-lessons/:lessonId/recording",
} as const;

export function scheduleLessonPath(classId: string, subjectId: string): string {
  return `/teacher/lms/live-lessons/schedule/${encodeURIComponent(classId)}/${encodeURIComponent(subjectId)}`;
}

export function joinLessonPath(lessonId: string): string {
  return `/teacher/lms/live-lessons/${encodeURIComponent(lessonId)}/join`;
}

export function recordingLessonPath(lessonId: string): string {
  return `/teacher/lms/live-lessons/${encodeURIComponent(lessonId)}/recording`;
}

/**
 * The non-video alternative (notes or transcript). Release 1 has no
 * lesson-specific notes route, so it points at the teacher's course materials.
 */
export const NON_VIDEO_ALTERNATIVE_HREF = "/teacher/course-materials";

export const TEACHER_CLASSES_QUERY_KEY = ["lms-video", "teacher-my-classes"] as const;
export const LIVE_LESSONS_QUERY_KEY = ["lms-video", "lessons"] as const;
