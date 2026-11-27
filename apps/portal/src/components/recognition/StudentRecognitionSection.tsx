import { useState, type ReactNode } from "react";
import { useInfiniteQuery } from "@tanstack/react-query";
import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Skeleton from "@mui/material/Skeleton";
import Typography from "@mui/material/Typography";
import { useOnlineStatus } from "@/hooks/useOnlineStatus";
import {
  fetchStudentRecognition,
  recognitionVersionChain,
  type RecognitionAward,
} from "@/lib/api/recognition";
import { RecognitionBadgeTile } from "./RecognitionBadgeTile";
import { RecognitionHistory } from "./RecognitionHistory";

function statusOf(error: unknown): number | undefined {
  const status = (error as { response?: { status?: number } } | null)?.response?.status;
  return typeof status === "number" ? status : undefined;
}

/**
 * Staff view of a learner's recognition (feature 63 US-63.3). Reads the
 * audience-filtered list from GET /recognition/students/:studentId. Badges
 * are listed in server order: no leaderboard, no streak counter, no rank.
 * Learner- and guardian-facing recognition is milestone P3 (LB-08) and is not
 * part of this view. Online-only: nothing is cached for offline use.
 */
export function StudentRecognitionSection({ studentId }: { studentId: string | undefined }) {
  const isOnline = useOnlineStatus();
  const [historyFor, setHistoryFor] = useState<RecognitionAward | null>(null);
  const query = useInfiniteQuery({
    queryKey: ["student_recognition", studentId],
    queryFn: ({ pageParam }) => fetchStudentRecognition(studentId as string, { after: pageParam, limit: 25 }),
    initialPageParam: null as string | null,
    getNextPageParam: (last) => (last.hasMore ? last.nextCursor : null),
    enabled: !!studentId && isOnline,
    retry: false,
    gcTime: 0,
  });
  const awards = query.data?.pages.flatMap((page) => page.items) ?? [];

  let body: ReactNode;
  if (!isOnline) {
    body = <Alert severity="info">Recognition is online-only. Reconnect to see it.</Alert>;
  } else if (query.isLoading) {
    body = (
      <Box aria-busy="true" aria-label="Loading recognition">
        <Skeleton variant="rectangular" height={72} sx={{ mb: 1 }} />
        <Skeleton variant="rectangular" height={72} />
      </Box>
    );
  } else if (query.isError) {
    const status = statusOf(query.error);
    body =
      status === 403 || status === 404 ? (
        <Alert severity="warning">Recognition for this learner is not available to you.</Alert>
      ) : (
        <Alert
          severity="error"
          action={
            <Button color="inherit" size="small" onClick={() => void query.refetch()}>
              Retry
            </Button>
          }
        >
          Recognition could not be loaded. Please try again.
        </Alert>
      );
  } else if (awards.length === 0) {
    body = <Typography variant="body2" sx={{ color: "text.secondary" }}>No recognition recorded for this learner.</Typography>;
  } else {
    body = (
      <Box component="ul" aria-label="Recognition badges" sx={{ listStyle: "none", m: 0, p: 0, display: "grid", gap: 1.5 }}>
        {awards.map((award) => (
          <Box component="li" key={award.awardId}>
            <RecognitionBadgeTile award={award} onShowHistory={setHistoryFor} />
          </Box>
        ))}
      </Box>
    );
  }

  return (
    <Box component="section" aria-labelledby="student-recognition-title" sx={{ display: "flex", flexDirection: "column", gap: 1.5 }}>
      <Typography id="student-recognition-title" variant="h6" component="h2">
        Recognition
      </Typography>
      {body}
      {query.hasNextPage ? (
        <Button
          variant="text"
          sx={{ alignSelf: "flex-start" }}
          disabled={query.isFetchingNextPage}
          onClick={() => void query.fetchNextPage()}
        >
          {query.isFetchingNextPage ? "Loading..." : "Show more recognition"}
        </Button>
      ) : null}
      <RecognitionHistory
        versions={historyFor ? recognitionVersionChain(historyFor, awards) : []}
        onClose={() => setHistoryFor(null)}
      />
    </Box>
  );
}
