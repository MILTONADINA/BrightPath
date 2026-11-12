/**
 * Feature 72 FR-002 / US-72.2 teacher route: join a live lesson as host.
 *
 * Route: /teacher/lms/live-lessons/:lessonId/join (teacher only; the learner
 * join route is out of scope until LB-08 approves it).
 *
 * The lesson id comes from the URL and is only passed to NestJS, which issues
 * a fresh, personal, single-use handoff or denies. No provider launcher is
 * approved in release 1 (no signed release profile lists a video provider),
 * so the handoff is dropped immediately: it is never rendered, stored or
 * copied, and the page says the video launcher is not available. The
 * non-video alternative is always shown.
 */
import { useState } from "react";
import Alert from "@mui/material/Alert";
import { useParams } from "react-router-dom";
import JoinLiveLesson from "../JoinLiveLesson";
import type { JoinHandoff } from "../lessonVideoApi";
import { isUuid, NON_VIDEO_ALTERNATIVE_HREF } from "./liveLessonRouteIds";
import { LiveLessonNotAvailable, LiveLessonPageFrame } from "./LiveLessonRouteParts";

export default function LiveLessonJoinPage() {
  const { lessonId } = useParams<{ lessonId: string }>();
  const [launcherUnavailable, setLauncherUnavailable] = useState(false);

  // Deny by default: there is no approved launcher to hand the token to.
  const onHandoff = (_handoff: JoinHandoff) => {
    setLauncherUnavailable(true);
  };

  return (
    <LiveLessonPageFrame title="Join a live lesson">
      {isUuid(lessonId) ? (
        <>
          <JoinLiveLesson
            lessonId={lessonId}
            title="Live lesson"
            alternativeHref={NON_VIDEO_ALTERNATIVE_HREF}
            onHandoff={onHandoff}
          />
          <div aria-live="polite">
            {launcherUnavailable && (
              <Alert severity="info" data-testid="join-launcher-unavailable">
                The video launcher is not available in this release. Use the lesson notes instead.
              </Alert>
            )}
          </div>
        </>
      ) : (
        <LiveLessonNotAvailable />
      )}
    </LiveLessonPageFrame>
  );
}
