/**
 * Feature 72 FR-004 / US-72.4 teacher route: host recording controls.
 *
 * Route: /teacher/lms/live-lessons/:lessonId/recording (teacher only).
 * Recording is off by default; every transition is decided by NestJS
 * (host authority, consent/lawful purpose, notice, minor protection,
 * retention, captions/transcript, provider controls, emergency stop). The
 * controls announce state changes through their own live region. A malformed
 * lesson id shows the same neutral state as an unknown lesson.
 */
import { useParams } from "react-router-dom";
import RecordingControls from "../../video-recording/RecordingControls";
import { isUuid } from "./liveLessonRouteIds";
import { LiveLessonNotAvailable, LiveLessonPageFrame } from "./LiveLessonRouteParts";

export default function LiveLessonRecordingPage() {
  const { lessonId } = useParams<{ lessonId: string }>();
  return (
    <LiveLessonPageFrame title="Lesson recording">
      {isUuid(lessonId) ? <RecordingControls lessonId={lessonId} /> : <LiveLessonNotAvailable />}
    </LiveLessonPageFrame>
  );
}
