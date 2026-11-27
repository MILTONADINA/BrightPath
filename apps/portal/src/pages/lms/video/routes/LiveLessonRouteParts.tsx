/**
 * Shared presentational parts for the feature 72 teacher live-lesson routes:
 * the page frame, a neutral not-available state (identical for "does not
 * exist", "not yours" and "malformed id", so nothing leaks existence), and the
 * always-visible non-video alternative.
 */
import type { ReactNode } from "react";
import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Link from "@mui/material/Link";
import Skeleton from "@mui/material/Skeleton";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import { Link as RouterLink } from "react-router-dom";
import { LIVE_LESSON_ROUTES, NON_VIDEO_ALTERNATIVE_HREF } from "./liveLessonRouteIds";

export function LiveLessonPageFrame({ title, children }: { title: string; children: ReactNode }) {
  return (
    <Box sx={{ display: "flex", flexDirection: "column", gap: 3, p: { xs: 2, md: 3 } }}>
      <Stack direction={{ xs: "column", sm: "row" }} spacing={2} alignItems={{ sm: "center" }}>
        <Typography component="h1" variant="h4" sx={{ flexGrow: 1, fontWeight: 700 }}>
          {title}
        </Typography>
        <Button component={RouterLink} to={LIVE_LESSON_ROUTES.list} variant="text" sx={{ minHeight: 48 }}>
          Back to live lessons
        </Button>
      </Stack>
      <Typography variant="body2" color="text.secondary">
        Live video is online-only. Every lesson keeps a text or transcript alternative.
      </Typography>
      {children}
      <NonVideoAlternative />
    </Box>
  );
}

export function NonVideoAlternative() {
  return (
    <Typography variant="body2" data-testid="route-non-video-alternative">
      Prefer not to use video, or the connection is poor?{" "}
      <Link component={RouterLink} to={NON_VIDEO_ALTERNATIVE_HREF} underline="always">
        Open the lesson notes and materials
      </Link>
      .
    </Typography>
  );
}

export function LiveLessonLoading() {
  return (
    <Box data-testid="live-lesson-loading" aria-busy="true" aria-live="polite">
      <Skeleton variant="rectangular" height={56} sx={{ mb: 1 }} />
      <Skeleton variant="rectangular" height={56} />
    </Box>
  );
}

/** One neutral message for every "cannot see this" outcome. */
export function LiveLessonNotAvailable({ message }: { message?: string }) {
  return (
    <Alert severity="info" data-testid="live-lesson-not-available" aria-live="polite">
      {message ?? "This lesson is not available."}
    </Alert>
  );
}

export function LiveLessonLoadError({ onRetry }: { onRetry?: () => void }) {
  return (
    <Alert
      severity="error"
      data-testid="live-lesson-error"
      aria-live="polite"
      action={
        onRetry ? (
          <Button color="inherit" onClick={onRetry} sx={{ minHeight: 48 }}>
            Try again
          </Button>
        ) : undefined
      }
    >
      We could not load this page. Check your connection and try again.
    </Alert>
  );
}
