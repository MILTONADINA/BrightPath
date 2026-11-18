/**
 * Feature 72 FR-002 / US-72.2 teacher route: schedule a live lesson.
 *
 * Route: /teacher/lms/live-lessons/schedule/:classId/:subjectId (teacher only).
 * The class/subject ids come from the URL and are only passed to NestJS; the
 * display label is read from the caller's own /teacher/my-classes list, and
 * the backend re-derives the teaching assignment, audience and school
 * timezone on POST /lms/lessons. A class the caller does not currently teach,
 * a class that does not exist and a malformed id all show the same neutral
 * denial, so nothing leaks existence.
 */
import type { ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import { useParams } from "react-router-dom";
import { fetchTeacherClassesWithDetails } from "@/lib/api/teacher/classes-and-materials";
import { useTenantConfig } from "@/hooks/useTenantConfig";
import ScheduleLiveLesson from "../ScheduleLiveLesson";
import { isUuid, TEACHER_CLASSES_QUERY_KEY } from "./liveLessonRouteIds";
import {
  LiveLessonLoadError,
  LiveLessonLoading,
  LiveLessonNotAvailable,
  LiveLessonPageFrame,
} from "./LiveLessonRouteParts";

const DENIED_TEXT = "You cannot schedule a live lesson for this class.";

export default function LiveLessonSchedulePage() {
  const { classId, subjectId } = useParams<{ classId: string; subjectId: string }>();
  const validIds = isUuid(classId) && isUuid(subjectId);
  const tenant = useTenantConfig();

  const classes = useQuery({
    queryKey: TEACHER_CLASSES_QUERY_KEY,
    // The helper ignores its arguments: /teacher/my-classes is JWT-self scoped.
    queryFn: () => fetchTeacherClassesWithDetails("", ""),
    enabled: validIds,
    retry: false,
  });

  let body: ReactNode;
  if (!validIds) {
    body = <LiveLessonNotAvailable message={DENIED_TEXT} />;
  } else if (classes.isLoading || tenant.isLoading) {
    body = <LiveLessonLoading />;
  } else if (classes.isError || tenant.isError || !tenant.config) {
    // Without the school's configured time zone the wall-clock inputs would be
    // shown against the wrong zone, so scheduling is not offered.
    body = <LiveLessonLoadError onRetry={() => void Promise.all([classes.refetch(), tenant.refetch()])} />;
  } else {
    const match = (classes.data ?? []).find((c) => c.class_id === classId && c.subject_id === subjectId);
    body = match ? (
      <ScheduleLiveLesson
        classId={classId}
        subjectId={subjectId}
        label={`${match.class_name} - ${match.subject_name}`}
        schoolTimezone={tenant.locale.timezone}
      />
    ) : (
      <LiveLessonNotAvailable message={DENIED_TEXT} />
    );
  }

  return <LiveLessonPageFrame title="Schedule a live lesson">{body}</LiveLessonPageFrame>;
}
