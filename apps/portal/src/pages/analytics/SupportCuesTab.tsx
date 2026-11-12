import FlagIcon from "@mui/icons-material/Flag";
import Box from "@mui/material/Box";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { LoadingSpinner } from "@/components/shared/LoadingSpinner";
import { useAuth } from "@/contexts/AuthContext";
import { useOnlineStatus } from "@/hooks/useOnlineStatus";
import { useReviewSupportCue, useSupportCueQueue } from "@/hooks/useSupportCues";
import { cueReasonLabel, type SupportCueReviewOutcome } from "@/lib/api/analytics";

const OUTCOMES: { outcome: SupportCueReviewOutcome; label: string }[] = [
  { outcome: "CONFIRM", label: "Confirm" },
  { outcome: "DISMISS", label: "Dismiss" },
  { outcome: "NEEDS_INFO", label: "Need more info" },
];

function statusOf(error: unknown): number | undefined {
  const status = (error as { response?: { status?: number } } | null)?.response?.status;
  return typeof status === "number" ? status : undefined;
}

/**
 * Support cues tab (feature 63, US-63.2): cues are suggestions that need a
 * person to review them. They are not decisions and create no at-risk state.
 * Online-only: nothing is cached for offline use.
 */
export function SupportCuesTab() {
  const isOnline = useOnlineStatus();
  const { getCurrentOrganizationId } = useAuth();
  const queue = useSupportCueQueue();
  const review = useReviewSupportCue();
  const page = queue.data;

  return (
    <Card>
      <CardHeader>
        <CardTitle sx={{ display: "flex", alignItems: "center", gap: 1 }}>
          <FlagIcon sx={{ height: 20, width: 20, color: "text.secondary" }} />
          Support cues - need your review
        </CardTitle>
        <CardDescription>
          Cues are suggestions, not decisions. Nothing happens to a learner until a person reviews it.
        </CardDescription>
      </CardHeader>
      <CardContent>
        {!isOnline ? (
          <Alert><AlertDescription>Support cues are online-only. Reconnect to review them.</AlertDescription></Alert>
        ) : !getCurrentOrganizationId() ? (
          <Alert><AlertDescription>Select a school to see its support cues.</AlertDescription></Alert>
        ) : queue.isLoading ? (
          <LoadingSpinner />
        ) : queue.isError ? (
          <Alert variant="destructive">
            <AlertDescription>
              {statusOf(queue.error) === 403 || statusOf(queue.error) === 404
                ? "Support cues are not available to you for this school."
                : "Support cues could not be loaded. Please try again."}
              {statusOf(queue.error) === undefined || statusOf(queue.error) === 500 ? (
                <Button variant="outline" size="sm" onClick={() => void queue.refetch()} sx={{ ml: 1 }}>Retry</Button>
              ) : null}
            </AlertDescription>
          </Alert>
        ) : !page || page.rows.length === 0 ? (
          <Box sx={{ textAlign: "center", py: 6, color: "text.secondary" }}>No support cues need review.</Box>
        ) : (
          <Box sx={{ display: "flex", flexDirection: "column", gap: 2 }}>
            <Box component="p" sx={{ fontSize: "0.875rem", color: "text.secondary" }}>
              Showing {page.rows.length} of {page.totalOpen} open cues.
            </Box>
            {page.rows.map((row) => (
              <Box key={row.cueId} sx={{ border: 1, borderColor: "divider", borderRadius: 2, p: 2, display: "flex", flexDirection: "column", gap: 1 }}>
                <Badge variant="outline" sx={{ alignSelf: "flex-start" }}>
                  {row.state === "UNDER_REVIEW" ? "Under review" : "Suggested - needs review"}
                </Badge>
                <Box component="p" sx={{ fontWeight: 500 }}>Why this was suggested:</Box>
                {row.reasonCodes.map((code) => (
                  <Box key={`${row.cueId}-${code}`} sx={{ color: "text.secondary" }}>- {cueReasonLabel(code)}</Box>
                ))}
                <Box component="p" sx={{ fontSize: "0.875rem", color: "text.secondary" }}>
                  Based on: {row.sources.join(", ")}.
                  {row.missingSources.length > 0 ? ` Missing: ${row.missingSources.join(", ")}.` : ""} {row.limits}
                </Box>
                <Box sx={{ display: "flex", gap: 1, flexWrap: "wrap" }}>
                  {OUTCOMES.map(({ outcome, label }) => (
                    <Button
                      key={outcome}
                      size="sm"
                      variant="outline"
                      disabled={review.isPending}
                      onClick={() => review.mutate({ cueId: row.cueId, outcome })}
                    >
                      {label}
                    </Button>
                  ))}
                </Box>
              </Box>
            ))}
            {review.isError && (
              <Alert variant="destructive"><AlertDescription>The review could not be saved. Reload the queue and try again.</AlertDescription></Alert>
            )}
          </Box>
        )}
      </CardContent>
    </Card>
  );
}
