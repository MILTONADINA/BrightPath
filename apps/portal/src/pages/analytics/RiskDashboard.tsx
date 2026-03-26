/**
 * Risk Dashboard Page
 *
 * Displays at-risk students, alerts, and analytics overview for principals and teachers.
 * Part of Phase 3.1 Predictive Analytics.
 */

import { useState } from "react";
import AssignmentIcon from "@mui/icons-material/Assignment";
import CalendarTodayIcon from "@mui/icons-material/CalendarToday";
import CancelIcon from "@mui/icons-material/Cancel";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import NotificationsIcon from "@mui/icons-material/Notifications";
import PeopleIcon from "@mui/icons-material/People";
import RefreshIcon from "@mui/icons-material/Refresh";
import SchoolIcon from "@mui/icons-material/School";
import TrendingDownIcon from "@mui/icons-material/TrendingDown";
import TrendingUpIcon from "@mui/icons-material/TrendingUp";
import VisibilityIcon from "@mui/icons-material/Visibility";
import WarningIcon from "@mui/icons-material/Warning";
import { PageHeader } from "@/components/layout/PageHeader";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Progress } from "@/components/ui/progress";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { Skeleton } from "@/components/ui/skeleton";
import {
  useRiskDashboardStats,
  useStudentRiskScores,
  useRiskAlerts,
  useAcknowledgeAlert,
  useResolveAlert,
  useDismissAlert,
  useBulkCalculateRiskScores,
  type RiskLevel,
  type RiskAlert,
  type StudentRiskScore,
} from "@/hooks/usePredictiveAnalytics";
import { formatDistanceToNow } from "date-fns";
import Box from "@mui/material/Box";

const _riskLevelColors: Record<RiskLevel, string> = {
  critical: "bg-red-500",
  high: "bg-orange-500",
  moderate: "bg-yellow-500",
  low: "bg-green-500",
};

const riskLevelBadgeVariants: Record<
  RiskLevel,
  "destructive" | "default" | "secondary" | "outline"
> = {
  critical: "destructive",
  high: "destructive",
  moderate: "default",
  low: "secondary",
};

export default function RiskDashboard() {
  const [selectedRiskLevel, setSelectedRiskLevel] = useState<RiskLevel | "all">(
    "all"
  );
  const [resolveDialogOpen, setResolveDialogOpen] = useState(false);
  const [selectedAlert, setSelectedAlert] = useState<RiskAlert | null>(null);
  const [resolutionNotes, setResolutionNotes] = useState("");

  // Queries
  const { data: stats, isLoading: statsLoading } = useRiskDashboardStats();
  const { data: riskScores, isLoading: scoresLoading } = useStudentRiskScores({
    riskLevel: selectedRiskLevel === "all" ? undefined : selectedRiskLevel,
  });
  const { data: alerts, isLoading: alertsLoading } = useRiskAlerts({
    status: ["active", "acknowledged"],
    limit: 50,
  });

  // Mutations
  const acknowledgeAlert = useAcknowledgeAlert();
  const resolveAlert = useResolveAlert();
  const dismissAlert = useDismissAlert();
  const bulkCalculate = useBulkCalculateRiskScores();

  const handleResolve = () => {
    if (!selectedAlert) return;
    resolveAlert.mutate(
      { alertId: selectedAlert.id, notes: resolutionNotes },
      {
        onSuccess: () => {
          setResolveDialogOpen(false);
          setSelectedAlert(null);
          setResolutionNotes("");
        },
      }
    );
  };

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <PageHeader
        title="Risk Analytics Dashboard"
        description="Monitor at-risk students and take early intervention actions"
        actions={
          <Button
            onClick={() => bulkCalculate.mutate(undefined)}
            disabled={bulkCalculate.isPending}
          >
            <RefreshIcon sx={{ height: 16, width: 16, mr: 1 }} />
            Recalculate All
          </Button>
        }
      />

      {/* Stats Overview */}
      <Box sx={{ gridTemplateColumns: { lg: 'repeat(5, 1fr)' } ,  display: 'grid', gap: 2 }}>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>
              Total Students
            </CardTitle>
            <PeopleIcon sx={{ height: 16, width: 16, color: 'text.secondary' }} />
          </CardHeader>
          <CardContent>
            {statsLoading ? (
              <Skeleton sx={{ height: 32, width: 64 }} />
            ) : (
              <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>
                {stats?.totalStudents || 0}
              </Box>
            )}
          </CardContent>
        </Card>

        <Card className="border-red-200 dark:bg-red-950/20" sx={{ bgcolor: 'error.light' }}>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle className="dark:text-red-400" sx={{ fontSize: '0.875rem', fontWeight: 500, color: 'error.main' }}>
              Critical Risk
            </CardTitle>
            <WarningIcon sx={{ height: 16, width: 16, color: 'error.main' }} />
          </CardHeader>
          <CardContent>
            {statsLoading ? (
              <Skeleton sx={{ height: 32, width: 64 }} />
            ) : (
              <Box className="dark:text-red-400" sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'red.700' }}>
                {stats?.criticalRisk || 0}
              </Box>
            )}
          </CardContent>
        </Card>

        <Card className="border-orange-200 dark:bg-orange-950/20" sx={{ bgcolor: 'warning.light' }}>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle className="dark:text-orange-400" sx={{ fontSize: '0.875rem', fontWeight: 500, color: 'warning.main' }}>
              High Risk
            </CardTitle>
            <TrendingDownIcon sx={{ height: 16, width: 16, color: 'warning.main' }} />
          </CardHeader>
          <CardContent>
            {statsLoading ? (
              <Skeleton sx={{ height: 32, width: 64 }} />
            ) : (
              <Box className="dark:text-orange-400" sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'orange.700' }}>
                {stats?.highRisk || 0}
              </Box>
            )}
          </CardContent>
        </Card>

        <Card className="border-yellow-200 dark:bg-yellow-950/20" sx={{ bgcolor: 'warning.light' }}>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle className="dark:text-yellow-400" sx={{ fontSize: '0.875rem', fontWeight: 500, color: 'warning.main' }}>
              Moderate Risk
            </CardTitle>
            <TrendingUpIcon sx={{ height: 16, width: 16, color: 'warning.main' }} />
          </CardHeader>
          <CardContent>
            {statsLoading ? (
              <Skeleton sx={{ height: 32, width: 64 }} />
            ) : (
              <Box className="dark:text-yellow-400" sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'yellow.700' }}>
                {stats?.moderateRisk || 0}
              </Box>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Active Alerts</CardTitle>
            <NotificationsIcon sx={{ height: 16, width: 16, color: 'text.secondary' }} />
          </CardHeader>
          <CardContent>
            {statsLoading ? (
              <Skeleton sx={{ height: 32, width: 64 }} />
            ) : (
              <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>
                {stats?.activeAlerts || 0}
              </Box>
            )}
            {stats?.unacknowledgedAlerts ? (
              <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary', mt: 0.5 }}>
                {stats.unacknowledgedAlerts} unacknowledged
              </Box>
            ) : null}
          </CardContent>
        </Card>
      </Box>

      {/* Main Content Tabs */}
      <Tabs defaultValue="at-risk" sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
        <TabsList>
          <TabsTrigger value="at-risk">At-Risk Students</TabsTrigger>
          <TabsTrigger value="alerts">
            Alerts
            {stats?.unacknowledgedAlerts ? (
              <Badge variant="destructive" sx={{ ml: 1 }}>
                {stats.unacknowledgedAlerts}
              </Badge>
            ) : null}
          </TabsTrigger>
        </TabsList>

        <TabsContent value="at-risk" sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
            <Select
              value={selectedRiskLevel}
              onValueChange={(v) =>
                setSelectedRiskLevel(v as RiskLevel | "all")
              }
            >
              <SelectTrigger sx={{ width: '180px' }}>
                <SelectValue placeholder="Filter by risk level" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Levels</SelectItem>
                <SelectItem value="critical">Critical</SelectItem>
                <SelectItem value="high">High</SelectItem>
                <SelectItem value="moderate">Moderate</SelectItem>
                <SelectItem value="low">Low</SelectItem>
              </SelectContent>
            </Select>
          </Box>

          {scoresLoading ? (
            <Box sx={{ gridTemplateColumns: { lg: 'repeat(3, 1fr)' } ,  display: 'grid', gap: 2 }}>
              {[...Array(6)].map((_, i) => (
                <Skeleton key={i} sx={{ height: 192 }} />
              ))}
            </Box>
          ) : riskScores?.length === 0 ? (
            <Alert>
              <CheckCircleIcon sx={{ height: 16, width: 16 }} />
              <AlertTitle>No At-Risk Students</AlertTitle>
              <AlertDescription>
                {selectedRiskLevel === "all"
                  ? "No students have been identified as at-risk. Run a recalculation to update risk scores."
                  : `No students with ${selectedRiskLevel} risk level found.`}
              </AlertDescription>
            </Alert>
          ) : (
            <Box sx={{ gridTemplateColumns: { lg: 'repeat(3, 1fr)' } ,  display: 'grid', gap: 2 }}>
              {riskScores?.map((score) => (
                <StudentRiskCard key={score.id} score={score} />
              ))}
            </Box>
          )}
        </TabsContent>

        <TabsContent value="alerts" sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          {alertsLoading ? (
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
              {[...Array(5)].map((_, i) => (
                <Skeleton key={i} sx={{ height: 96 }} />
              ))}
            </Box>
          ) : alerts?.length === 0 ? (
            <Alert>
              <CheckCircleIcon sx={{ height: 16, width: 16 }} />
              <AlertTitle>No Active Alerts</AlertTitle>
              <AlertDescription>
                All alerts have been resolved or dismissed.
              </AlertDescription>
            </Alert>
          ) : (
            <ScrollArea sx={{ height: '600px' }}>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, pr: 2 }}>
                {alerts?.map((alert) => (
                  <Card key={alert.id}>
                    <CardHeader sx={{ pb: 1 }}>
                      <Box sx={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between' }}>
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                          <WarningIcon sx={{ height: 20, width: 20 }} />
                          <div>
                            <CardTitle sx={{ fontSize: '1rem' }}>
                              {alert.title}
                            </CardTitle>
                            <CardDescription>
                              {alert.student?.first_name}{" "}
                              {alert.student?.last_name}
                              {alert.student?.class?.name &&
                                ` • ${alert.student.class.name}`}
                            </CardDescription>
                          </div>
                        </Box>
                        <Badge
                          variant={
                            alert.status === "acknowledged"
                              ? "secondary"
                              : "destructive"
                          }
                        >
                          {alert.status}
                        </Badge>
                      </Box>
                    </CardHeader>
                    <CardContent>
                      <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary', mb: 2 }}>
                        {alert.description}
                      </Box>
                      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                        <Box component="span" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
                          {formatDistanceToNow(new Date(alert.created_at), {
                            addSuffix: true,
                          })}
                        </Box>
                        <Box sx={{ display: 'flex', gap: 1 }}>
                          {alert.status === "active" && (
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => acknowledgeAlert.mutate(alert.id)}
                              disabled={acknowledgeAlert.isPending}
                            >
                              <VisibilityIcon sx={{ height: 16, width: 16, mr: 0.5 }} />
                              Acknowledge
                            </Button>
                          )}
                          <Dialog
                            open={
                              resolveDialogOpen &&
                              selectedAlert?.id === alert.id
                            }
                            onOpenChange={(open) => {
                              setResolveDialogOpen(open);
                              if (open) setSelectedAlert(alert);
                            }}
                          >
                            <DialogTrigger asChild>
                              <Button size="sm" variant="secondary">
                                <CheckCircleIcon sx={{ height: 16, width: 16, mr: 0.5 }} />
                                Resolve
                              </Button>
                            </DialogTrigger>
                            <DialogContent>
                              <DialogHeader>
                                <DialogTitle>Resolve Alert</DialogTitle>
                                <DialogDescription>
                                  Add notes about how this alert was addressed.
                                </DialogDescription>
                              </DialogHeader>
                              <Textarea
                                placeholder="Resolution notes (optional)"
                                value={resolutionNotes}
                                onChange={(e) =>
                                  setResolutionNotes(e.target.value)
                                }
                                rows={4}
                              />
                              <DialogFooter>
                                <Button
                                  variant="outline"
                                  onClick={() => setResolveDialogOpen(false)}
                                >
                                  Cancel
                                </Button>
                                <Button
                                  onClick={handleResolve}
                                  disabled={resolveAlert.isPending}
                                >
                                  Resolve Alert
                                </Button>
                              </DialogFooter>
                            </DialogContent>
                          </Dialog>
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => dismissAlert.mutate(alert.id)}
                            disabled={dismissAlert.isPending}
                          >
                            <CancelIcon sx={{ height: 16, width: 16 }} />
                          </Button>
                        </Box>
                      </Box>
                    </CardContent>
                  </Card>
                ))}
              </Box>
            </ScrollArea>
          )}
        </TabsContent>
      </Tabs>

      {/* Risk Level Legend */}
      <Card>
        <CardHeader>
          <CardTitle sx={{ fontSize: '0.875rem' }}>Risk Level Guide</CardTitle>
        </CardHeader>
        <CardContent>
          <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 3, fontSize: '0.875rem' }}>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
              <Box sx={{ width: '12px', height: '12px', borderRadius: '9999px', bgcolor: 'red.500' }}/>
              <span>
                <strong>Critical (75-100)</strong>: Immediate intervention
                required
              </span>
            </Box>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
              <Box sx={{ width: '12px', height: '12px', borderRadius: '9999px', bgcolor: 'orange.500' }}/>
              <span>
                <strong>High (50-74)</strong>: Close monitoring needed
              </span>
            </Box>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
              <Box sx={{ width: '12px', height: '12px', borderRadius: '9999px', bgcolor: 'yellow.500' }}/>
              <span>
                <strong>Moderate (25-49)</strong>: Some concerns present
              </span>
            </Box>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
              <Box sx={{ width: '12px', height: '12px', borderRadius: '9999px', bgcolor: 'green.500' }}/>
              <span>
                <strong>Low (0-24)</strong>: On track
              </span>
            </Box>
          </Box>
        </CardContent>
      </Card>
    </Box>
  );
}

// ============================================
// Sub-components
// ============================================

function StudentRiskCard({ score }: { score: StudentRiskScore }) {
  const metrics = score.metrics || {};

  return (
    <Card>
      <CardHeader sx={{ pb: 1 }}>
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div>
            <CardTitle sx={{ fontSize: '1rem' }}>
              {score.student?.first_name} {score.student?.last_name}
            </CardTitle>
            <CardDescription>
              {score.student?.admission_number}
              {score.student?.class?.name && ` • ${score.student.class.name}`}
            </CardDescription>
          </div>
          <Badge variant={riskLevelBadgeVariants[score.risk_level]}>
            {score.risk_level}
          </Badge>
        </Box>
      </CardHeader>
      <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
        {/* Overall Risk Score */}
        <div>
          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: '0.875rem', mb: 0.5 }}>
            <span>Overall Risk</span>
            <Box component="span" sx={{ fontWeight: 500 }}>
              {Math.round(score.overall_risk_score)}%
            </Box>
          </Box>
          <Progress value={score.overall_risk_score} sx={{ height: 8 }} />
        </div>

        {/* Individual Risk Factors */}
        <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 1, fontSize: '0.75rem' }}>
          <Box sx={{ textAlign: 'center' }}>
            <CalendarTodayIcon sx={{ height: 16, width: 16, mx: 'auto', mb: 0.5, color: 'text.secondary' }} />
            <Box sx={{ fontWeight: 500 }}>
              {Math.round(score.attendance_risk)}%
            </Box>
            <Box sx={{ color: 'text.secondary' }}>Attendance</Box>
          </Box>
          <Box sx={{ textAlign: 'center' }}>
            <SchoolIcon sx={{ height: 16, width: 16, mx: 'auto', mb: 0.5, color: 'text.secondary' }} />
            <Box sx={{ fontWeight: 500 }}>{Math.round(score.grade_risk)}%</Box>
            <Box sx={{ color: 'text.secondary' }}>Grades</Box>
          </Box>
          <Box sx={{ textAlign: 'center' }}>
            <AssignmentIcon sx={{ height: 16, width: 16, mx: 'auto', mb: 0.5, color: 'text.secondary' }} />
            <Box sx={{ fontWeight: 500 }}>
              {Math.round(score.assignment_risk)}%
            </Box>
            <Box sx={{ color: 'text.secondary' }}>Assignments</Box>
          </Box>
        </Box>

        {/* Key Metrics */}
        <Box sx={{ fontSize: '0.75rem', color: 'text.secondary', borderTop: 1, borderColor: 'divider', pt: 1 }}>
          {metrics.attendance_rate !== undefined && (
            <div>Attendance: {metrics.attendance_rate.toFixed(1)}%</div>
          )}
          {metrics.grade_avg !== undefined && (
            <div>Grade Avg: {metrics.grade_avg.toFixed(1)}</div>
          )}
          {metrics.missing_assignments !== undefined && (
            <div>
              Missing Work: {metrics.missing_assignments}/
              {metrics.total_assignments}
            </div>
          )}
        </Box>

        <Button variant="outline" size="sm" sx={{ width: '100%' }}>
          <VisibilityIcon sx={{ height: 16, width: 16, mr: 1 }} />
          View Student Profile
        </Button>
      </CardContent>
    </Card>
  );
}
