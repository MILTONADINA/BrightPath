import FlagIcon from "@mui/icons-material/Flag";
import Box from "@mui/material/Box";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { cueReasonLabel, type RiskAlert, type RiskAlertCueState } from "@/lib/api/analytics";
import { format } from "date-fns";

/**
 * Feature 63 FR-007: legacy risk alerts shown as review-required cues. Each
 * row says "Suggested - needs review" (or its review state) in text, lists the
 * reasons and the limits statement, and shows no severity badge, score or
 * level. A banner states that cues are not decisions. Online-only: the page
 * reads the list from the backend and nothing is cached for offline use.
 */
export const ALERT_CUE_STATE_LABEL: Record<RiskAlertCueState, string> = {
  SUGGESTED: "Suggested - needs review",
  UNDER_REVIEW: "Under review",
  DISMISSED: "Dismissed by a reviewer",
};

export function AlertCuesBanner() {
  return (
    <Alert>
      <AlertDescription>
        These cues are suggestions from an older automatic rule. They are not decisions about a learner, and nothing
        happens to a learner until a person reviews the cue.
      </AlertDescription>
    </Alert>
  );
}

interface RiskAlertCuesListProps {
  alerts: readonly RiskAlert[];
  /** Compact list for the overview card; the full list shows dates and actions. */
  compact?: boolean;
  onStartReview?: (alertId: string) => void;
  reviewPending?: boolean;
}

export function RiskAlertCuesList({ alerts, compact = false, onStartReview, reviewPending }: RiskAlertCuesListProps) {
  if (alerts.length === 0) {
    return (
      <Box sx={{ textAlign: "center", py: compact ? 2 : 6, color: "text.secondary" }}>
        {compact ? "No active alerts" : "No alert cues to review"}
      </Box>
    );
  }
  return (
    <Box component="ul" aria-label="Alert cues" sx={{ listStyle: "none", m: 0, p: 0, display: "flex", flexDirection: "column", gap: 1.5 }}>
      {alerts.map((alert) => (
        <Box
          component="li"
          key={alert.alertId}
          sx={{ border: 1, borderColor: "divider", borderRadius: 1, p: compact ? 1 : 2, display: "flex", flexDirection: "column", gap: 0.5 }}
        >
          <Box sx={{ display: "flex", alignItems: "center", gap: 1, flexWrap: "wrap" }}>
            <FlagIcon aria-hidden sx={{ height: 18, width: 18, color: "text.secondary" }} />
            <Badge variant="outline">{ALERT_CUE_STATE_LABEL[alert.state]}</Badge>
            {!compact && alert.createdAt ? (
              <Box component="span" sx={{ fontSize: "0.75rem", color: "text.secondary" }}>
                Suggested {format(new Date(alert.createdAt), "MMM d, yyyy")}
              </Box>
            ) : null}
          </Box>
          <Box component="p" sx={{ fontSize: "0.875rem", m: 0 }}>Learner: {alert.studentId}</Box>
          <Box component="p" sx={{ fontWeight: 500, m: 0 }}>Why this was suggested:</Box>
          {alert.reasonCodes.map((code) => (
            <Box key={`${alert.alertId}-${code}`} sx={{ color: "text.secondary", fontSize: "0.875rem" }}>
              - {cueReasonLabel(code)}
            </Box>
          ))}
          <Box component="p" sx={{ fontSize: "0.75rem", color: "text.secondary", m: 0 }}>{alert.limits}</Box>
          {!compact && onStartReview && alert.state === "SUGGESTED" ? (
            <Button
              variant="outline"
              size="sm"
              disabled={reviewPending}
              onClick={() => onStartReview(alert.alertId)}
              sx={{ alignSelf: "flex-start" }}
            >
              Start review
            </Button>
          ) : null}
        </Box>
      ))}
    </Box>
  );
}
