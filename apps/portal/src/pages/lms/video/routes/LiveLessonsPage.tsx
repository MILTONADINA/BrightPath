/**
 * Feature 72 FR-002 teacher route: live-lesson hub.
 *
 * Route: /teacher/lms/live-lessons (teacher only). Lists the classes the
 * caller currently teaches (to start scheduling) and the lessons NestJS
 * returns from GET /lms/lessons (keyset pages of 25, never more than 100).
 * When the release profile lists no video operation the backend refuses
 * before any domain read and the page shows a neutral not-available state.
 */
import { useInfiniteQuery, useQuery } from "@tanstack/react-query";
import Alert from "@mui/material/Alert";
import Button from "@mui/material/Button";
import List from "@mui/material/List";
import ListItem from "@mui/material/ListItem";
import ListItemText from "@mui/material/ListItemText";
import Paper from "@mui/material/Paper";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import { Link as RouterLink } from "react-router-dom";
import { backendApi } from "@/lib/api/backendApi";
import { fetchTeacherClassesWithDetails } from "@/lib/api/teacher/classes-and-materials";
import { lessonErrorKind, type LiveLesson } from "../lessonVideoApi";
import {
  joinLessonPath,
  LIVE_LESSONS_QUERY_KEY,
  recordingLessonPath,
  scheduleLessonPath,
  TEACHER_CLASSES_QUERY_KEY,
} from "./liveLessonRouteIds";
import {
  LiveLessonLoadError,
  LiveLessonLoading,
  LiveLessonNotAvailable,
  LiveLessonPageFrame,
} from "./LiveLessonRouteParts";

const PAGE_SIZE = 25;

interface LessonPage {
  data: LiveLesson[];
  meta: { limit: number; total: number; hasMore: boolean; nextCursor: string | null };
}

function LessonsSection() {
  const lessons = useInfiniteQuery({
    queryKey: LIVE_LESSONS_QUERY_KEY,
    initialPageParam: null as string | null,
    queryFn: async ({ pageParam }) => {
      const params: Record<string, string | number> = { limit: PAGE_SIZE };
      if (pageParam) params.cursor = pageParam;
      const { data } = await backendApi.get<LessonPage>("/lms/lessons", { params });
      return data;
    },
    getNextPageParam: (last) => (last.meta.hasMore ? last.meta.nextCursor : null),
    retry: false,
  });

  if (lessons.isLoading) return <LiveLessonLoading />;
  if (lessons.isError) {
    const kind = lessonErrorKind(lessons.error);
    if (kind === "not_available") {
      return <LiveLessonNotAvailable message="Live lessons are not available for your school yet." />;
    }
    if (kind === "denied") return <LiveLessonNotAvailable message="Live lessons are not available to you." />;
    return <LiveLessonLoadError onRetry={() => void lessons.refetch()} />;
  }

  const rows = lessons.data?.pages.flatMap((p) => p.data) ?? [];
  if (rows.length === 0) {
    return (
      <Alert severity="info" data-testid="live-lessons-empty">
        No live lessons are scheduled yet.
      </Alert>
    );
  }

  return (
    <Stack spacing={1}>
      <List aria-label="Scheduled live lessons" data-testid="live-lessons-list">
        {rows.map((lesson) => (
          <ListItem key={lesson.id} divider sx={{ flexWrap: "wrap", gap: 1 }}>
            <ListItemText
              primary={`${lesson.local_date}, ${lesson.local_start_time}-${lesson.local_end_time} (school time, ${lesson.school_timezone})`}
              secondary={lesson.meeting_state === "creating" ? "Creating the meeting" : `Meeting ${lesson.meeting_state}`}
            />
            <Button component={RouterLink} to={joinLessonPath(lesson.id)} variant="outlined" sx={{ minHeight: 48 }}>
              Join
            </Button>
            <Button component={RouterLink} to={recordingLessonPath(lesson.id)} variant="text" sx={{ minHeight: 48 }}>
              Recording
            </Button>
          </ListItem>
        ))}
      </List>
      {lessons.hasNextPage && (
        <Button
          onClick={() => void lessons.fetchNextPage()}
          disabled={lessons.isFetchingNextPage}
          sx={{ minHeight: 48, alignSelf: "flex-start" }}
        >
          {lessons.isFetchingNextPage ? "Loading..." : "Show more lessons"}
        </Button>
      )}
    </Stack>
  );
}

function ClassesSection() {
  const classes = useQuery({
    queryKey: TEACHER_CLASSES_QUERY_KEY,
    queryFn: () => fetchTeacherClassesWithDetails("", ""),
    retry: false,
  });

  if (classes.isLoading) return <LiveLessonLoading />;
  if (classes.isError) return <LiveLessonLoadError onRetry={() => void classes.refetch()} />;
  const rows = classes.data ?? [];
  if (rows.length === 0) {
    return (
      <Alert severity="info" data-testid="live-lessons-no-classes">
        You have no current class assignments to schedule for.
      </Alert>
    );
  }
  return (
    <List aria-label="Classes you teach">
      {rows.map((c) => (
        <ListItem key={`${c.class_id}:${c.subject_id}`} divider sx={{ flexWrap: "wrap", gap: 1 }}>
          <ListItemText primary={`${c.class_name} - ${c.subject_name}`} />
          <Button
            component={RouterLink}
            to={scheduleLessonPath(c.class_id, c.subject_id)}
            variant="contained"
            sx={{ minHeight: 48 }}
          >
            Schedule
          </Button>
        </ListItem>
      ))}
    </List>
  );
}

export default function LiveLessonsPage() {
  return (
    <LiveLessonPageFrame title="Live lessons">
      <Paper variant="outlined" sx={{ p: 2 }} component="section" aria-labelledby="live-lessons-scheduled">
        <Typography id="live-lessons-scheduled" variant="h6" component="h2" gutterBottom>
          Scheduled lessons
        </Typography>
        <LessonsSection />
      </Paper>
      <Paper variant="outlined" sx={{ p: 2 }} component="section" aria-labelledby="live-lessons-classes">
        <Typography id="live-lessons-classes" variant="h6" component="h2" gutterBottom>
          Schedule for a class
        </Typography>
        <ClassesSection />
      </Paper>
    </LiveLessonPageFrame>
  );
}
