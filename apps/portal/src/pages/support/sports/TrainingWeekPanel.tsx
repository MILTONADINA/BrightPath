/**
 * "This Week's Training" panel for the Sports Coach dashboard.
 *
 * R121-06 / INV-TRUTH-002 — this block used to map a three-element literal
 * (`Monday 3:30 PM Endurance Training`, `Wednesday … Technical Drills`,
 * `Friday … Match Simulation`). It was byte-identical for every school on the
 * platform and was rendered under the school's own heading, so a coach whose
 * school had scheduled nothing still read it as this term's real schedule.
 *
 * The panel now derives its rows from the tenant's own sports events (the same
 * `/activities/sports/events` read the Fixtures tab uses), keeping only the
 * practice/training entries that fall inside the current Mon–Sun week. Three
 * outcomes are structurally distinct, because a failed read must never be
 * shown as a genuine empty schedule:
 *   - load failure  → red `role="alert"` panel + Retry
 *   - still loading → explicit loading row
 *   - no sessions   → "No training sessions scheduled this week"
 */
import ErrorOutlineIcon from "@mui/icons-material/ErrorOutline";
import Box from "@mui/material/Box";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type { SportsEvent } from "@/lib/api/sports";
import { selectWeekTrainingSessions } from "./training-week";

export interface SportsLoadErrorProps {
  testId: string;
  title: string;
  message: string;
  onRetry?: () => unknown;
}

/**
 * Failed-read state for the sports dashboard lists. Deliberately NOT the same
 * shape as the "nothing scheduled" empty states: an error must not be able to
 * read as a real, empty result.
 */
export function SportsLoadError({ testId, title, message, onRetry }: SportsLoadErrorProps) {
  return (
    <Box
      role="alert"
      data-testid={testId}
      sx={{
        display: "flex",
        flexDirection: "column",
        alignItems: "flex-start",
        gap: 1,
        p: 2,
        border: 1,
        borderColor: "error.main",
        borderRadius: "8px",
        color: "error.main",
      }}
    >
      <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
        <ErrorOutlineIcon sx={{ height: 20, width: 20 }} />
        <Box component="p" sx={{ fontWeight: 600 }}>{title}</Box>
      </Box>
      <Box component="p" sx={{ fontSize: "0.875rem" }}>{message}</Box>
      {onRetry && (
        <Button size="sm" variant="outline" onClick={() => { onRetry(); }}>Retry</Button>
      )}
    </Box>
  );
}

export interface TrainingWeekPanelProps {
  events?: SportsEvent[];
  isLoading?: boolean;
  isError?: boolean;
  onRetry?: () => unknown;
  /** Injectable clock — tests pin the week instead of depending on today. */
  now?: Date;
}

export function TrainingWeekPanel({ events, isLoading, isError, onRetry, now }: TrainingWeekPanelProps) {
  const sessions = selectWeekTrainingSessions(events, now ?? new Date());

  return (
    <Box sx={{ mt: 3 }}>
      <Box component="h4" sx={{ fontWeight: 500, mb: 1.5 }}>This Week&apos;s Training</Box>
      {isError ? (
        <SportsLoadError
          testId="training-week-error"
          title="Training schedule unavailable"
          message="This week's sessions could not be loaded, so none are listed here. This is not an empty schedule — retry to see the real sessions."
          onRetry={onRetry}
        />
      ) : isLoading ? (
        <Box data-testid="training-week-loading" sx={{ color: "text.secondary" }}>
          Loading this week&apos;s training…
        </Box>
      ) : sessions.length === 0 ? (
        <Box data-testid="training-week-empty" sx={{ color: "text.secondary" }}>
          <Box component="p">No training sessions scheduled this week.</Box>
          <Box component="p" sx={{ fontSize: "0.875rem", mt: 0.5 }}>
            Sessions added with Schedule Event → Practice Match appear here.
          </Box>
        </Box>
      ) : (
        <Box data-testid="training-week-list" sx={{ display: "flex", flexDirection: "column", gap: 1 }}>
          {sessions.map((session) => (
            <Box
              key={session.id}
              sx={{ display: "flex", alignItems: "center", justifyContent: "space-between", p: 1.5, border: 1, borderColor: "divider", borderRadius: "8px" }}
            >
              <div>
                <Box component="p" sx={{ fontWeight: 500 }}>{session.day}</Box>
                <Box component="p" sx={{ fontSize: "0.875rem", color: "text.secondary" }}>{session.focus}</Box>
              </div>
              <Badge variant="secondary">{session.time}</Badge>
            </Box>
          ))}
        </Box>
      )}
    </Box>
  );
}
