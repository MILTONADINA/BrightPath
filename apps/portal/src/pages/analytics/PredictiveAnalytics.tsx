/**
 * Support cue review page (/analytics/predictive), feature 63 FR-007 / US-63.2.
 *
 * The earlier page showed risk-level cards (critical / high / moderate / low)
 * computed from automatic risk scores and a bulk "recalculate" action. FR-007
 * says no automatic output may be presented as an at-risk finding, so this
 * page now shows only review-required cues: legacy alert cues and support
 * cues, each with reasons, sources and limits, under a "cues are not
 * decisions" banner. There is no risk level, severity count or recalculate
 * action. Online-only: the backend is read on demand and nothing is cached.
 */
import { useState } from "react";
import CircularProgress from "@mui/material/CircularProgress";
import Box from "@mui/material/Box";
import { ErrorState } from "@/components/shared/ErrorState";
import { PageHeader } from "@/components/shared/PageHeader";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { SupportCuesTab } from "./SupportCuesTab";
import { LearnerCuesTab } from "./LearnerCuesTab";
import { AlertCuesBanner, RiskAlertCuesList } from "./RiskAlertCuesList";
import { useRiskAlerts } from "@/hooks/usePredictiveAnalytics";

// FR-007: GET /analytics/risk/alerts returns review-required cues (no
// severity, score or level), so the alert cue list is read online-only.
const ALERT_CUES_AVAILABLE = true;

export default function PredictiveAnalytics() {
  const [activeTab, setActiveTab] = useState("overview");
  const { data: alerts, isLoading, error: alertsError } = useRiskAlerts(
    { state: ["SUGGESTED", "UNDER_REVIEW"] },
    ALERT_CUES_AVAILABLE,
  );
  const suggestedCount = alerts?.filter((a) => a.state === "SUGGESTED").length || 0;

  if (isLoading) {
    return (
      <Box sx={{ display: "flex", alignItems: "center", justifyContent: "center", minHeight: "400px" }}>
        <CircularProgress size={32} sx={{ color: "primary.main" }} />
      </Box>
    );
  }

  // An alert-cue read failure is shown inside the alert cards only, so the
  // Support Cues tab stays usable (FR-007).
  return (
    <Box sx={{ display: "flex", flexDirection: "column", gap: 3 }}>
      <PageHeader
        title="Support cues for review"
        description="Suggestions that need a person to review them. Cues are not decisions about a learner."
      />
      <AlertCuesBanner />

      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList>
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="alerts">
            Alert cues
            {suggestedCount > 0 && (
              <Badge variant="outline" sx={{ ml: 1 }}>
                {suggestedCount}
              </Badge>
            )}
          </TabsTrigger>
          <TabsTrigger value="students">Support Cues</TabsTrigger>
          <TabsTrigger value="learner">By learner</TabsTrigger>
        </TabsList>

        {/* Overview: recent alert cues (FR-007: review-required, never a risk finding) */}
        <TabsContent value="overview">
          <Card>
            <CardHeader>
              <CardTitle>Recent alert cues</CardTitle>
              <CardDescription>Suggestions that need a person to review them</CardDescription>
            </CardHeader>
            <CardContent>
              {alertsError ? (
                <Box component="p" sx={{ color: "text.secondary" }}>Alert cues could not be loaded.</Box>
              ) : (
                <RiskAlertCuesList alerts={(alerts ?? []).slice(0, 5)} compact />
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* Alert cues tab: legacy alerts as review-required cues (FR-007) */}
        <TabsContent value="alerts">
          <Card>
            <CardHeader>
              <CardTitle>Alert cues - need your review</CardTitle>
              <CardDescription>Suggested and under-review cues from the older alert rule</CardDescription>
            </CardHeader>
            <CardContent sx={{ display: "flex", flexDirection: "column", gap: 2 }}>
              {/* No review action here: the spec names none for legacy alert cues (deny by default). */}
              {alertsError ? (
                <ErrorState error={alertsError} title="Failed to load" message="Alert cues could not be loaded. Please try again." />
              ) : (
                <RiskAlertCuesList alerts={alerts ?? []} />
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="students">
          <SupportCuesTab />
        </TabsContent>

        <TabsContent value="learner">
          {/* Learner names are read only once this tab is opened. */}
          {activeTab === "learner" && <LearnerCuesTab />}
        </TabsContent>
      </Tabs>
    </Box>
  );
}
