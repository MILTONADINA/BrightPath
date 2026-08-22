/**
 * ECD Recent Activity
 *
 * The dashboard's "Recent Activity" card, driven by this tenant's own daily
 * activity reports (GET /institution/pre-primary/activity-reports?date=…).
 *
 * It used to map a four-element literal — Amara K. "Achieved 'Counts to 5'
 * milestone", Fatima M. "First successful potty use!", Blessing A. "Daily
 * report sent to parents" — rendered with the same icons as genuine records,
 * on every load, for every tenant, including a nursery with zero enrolled
 * children. No query on the page fed it, so a caregiver could read that a
 * report had gone out and skip sending the real one. The feed now shows only
 * rows that exist in the tenant's data, and states plainly when the read
 * returned nothing or failed.
 */

import AssignmentIcon from "@mui/icons-material/Assignment";
import FavoriteIcon from "@mui/icons-material/Favorite";
import MarkEmailReadIcon from "@mui/icons-material/MarkEmailRead";
import Box from "@mui/material/Box";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import type { ChildInfo, DailyActivityReport } from "@/lib/api/preprimary";
import {
  buildActivityEntries,
  formatActivityTime,
  type ECDActivityType,
} from "@/pages/preprimary/ecd-recent-activity-data";

const activityIconBg: Record<ECDActivityType, string> = {
  report: "info.light",
  sent: "success.light",
};

export interface ECDRecentActivityProps {
  reports?: DailyActivityReport[];
  roster?: ChildInfo[];
  isLoading?: boolean;
  error?: unknown;
}

export function ECDRecentActivity({
  reports,
  roster,
  isLoading = false,
  error = null,
}: ECDRecentActivityProps) {
  const entries = buildActivityEntries(reports, roster);

  return (
    <Card>
      <CardHeader>
        <CardTitle sx={{ display: "flex", alignItems: "center", gap: 1 }}>
          <FavoriteIcon
            sx={{ height: 20, width: 20, color: "secondary.main" }}
          />
          Recent Activity
        </CardTitle>
        <CardDescription>
          Daily reports recorded for your class today
        </CardDescription>
      </CardHeader>
      <CardContent>
        {error ? (
          <Alert variant="destructive" data-testid="recent-activity-error">
            <AlertTitle>Recent activity could not be loaded</AlertTitle>
            <AlertDescription>
              This list is unavailable, not empty — nothing shown here reflects
              what was actually recorded today. Reload to try again.
            </AlertDescription>
          </Alert>
        ) : isLoading ? (
          <Box
            data-testid="recent-activity-loading"
            sx={{ color: "text.secondary" }}
          >
            Loading recent activity…
          </Box>
        ) : entries.length === 0 ? (
          <Box
            data-testid="recent-activity-empty"
            sx={{ color: "text.secondary" }}
          >
            No daily reports recorded today yet.
          </Box>
        ) : (
          <Box
            data-testid="recent-activity-list"
            sx={{ display: "flex", flexDirection: "column", gap: 2 }}
          >
            {entries.map((entry) => (
              <Box
                key={entry.id}
                sx={{
                  display: "flex",
                  alignItems: "flex-start",
                  gap: 2,
                  p: 1.5,
                  bgcolor: "action.hover",
                  borderRadius: "8px",
                }}
              >
                <Box
                  sx={{
                    p: 1,
                    borderRadius: "9999px",
                    bgcolor: activityIconBg[entry.type],
                  }}
                >
                  {entry.type === "sent" ? (
                    <MarkEmailReadIcon
                      sx={{ height: 16, width: 16, color: "success.main" }}
                    />
                  ) : (
                    <AssignmentIcon
                      sx={{ height: 16, width: 16, color: "primary.main" }}
                    />
                  )}
                </Box>
                <Box sx={{ flex: 1 }}>
                  <Box component="p" sx={{ fontWeight: 500 }}>
                    {entry.childName}
                  </Box>
                  <Box
                    component="p"
                    sx={{ fontSize: "0.875rem", color: "text.secondary" }}
                  >
                    {entry.activity}
                  </Box>
                </Box>
                <Box
                  component="span"
                  sx={{ fontSize: "0.75rem", color: "text.secondary" }}
                >
                  {formatActivityTime(entry.at)}
                </Box>
              </Box>
            ))}
          </Box>
        )}
      </CardContent>
    </Card>
  );
}
