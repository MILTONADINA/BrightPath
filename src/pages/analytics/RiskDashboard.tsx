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
import { cn } from "@/lib/utils";

const riskLevelColors: Record<RiskLevel, string> = {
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
    <div className="space-y-6">
      <PageHeader
        title="Risk Analytics Dashboard"
        description="Monitor at-risk students and take early intervention actions"
        actions={
          <Button
            onClick={() => bulkCalculate.mutate(undefined)}
            disabled={bulkCalculate.isPending}
          >
            <RefreshIcon
              className={cn(
                "h-4 w-4 mr-2",
                bulkCalculate.isPending && "animate-spin"
              )}
            />
            Recalculate All
          </Button>
        }
      />

      {/* Stats Overview */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-5">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">
              Total Students
            </CardTitle>
            <PeopleIcon className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            {statsLoading ? (
              <Skeleton className="h-8 w-16" />
            ) : (
              <div className="text-2xl font-bold">
                {stats?.totalStudents || 0}
              </div>
            )}
          </CardContent>
        </Card>

        <Card className="border-red-200 bg-red-50 dark:bg-red-950/20">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium text-red-700 dark:text-red-400">
              Critical Risk
            </CardTitle>
            <WarningIcon className="h-4 w-4 text-red-500" />
          </CardHeader>
          <CardContent>
            {statsLoading ? (
              <Skeleton className="h-8 w-16" />
            ) : (
              <div className="text-2xl font-bold text-red-700 dark:text-red-400">
                {stats?.criticalRisk || 0}
              </div>
            )}
          </CardContent>
        </Card>

        <Card className="border-orange-200 bg-orange-50 dark:bg-orange-950/20">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium text-orange-700 dark:text-orange-400">
              High Risk
            </CardTitle>
            <TrendingDownIcon className="h-4 w-4 text-orange-500" />
          </CardHeader>
          <CardContent>
            {statsLoading ? (
              <Skeleton className="h-8 w-16" />
            ) : (
              <div className="text-2xl font-bold text-orange-700 dark:text-orange-400">
                {stats?.highRisk || 0}
              </div>
            )}
          </CardContent>
        </Card>

        <Card className="border-yellow-200 bg-yellow-50 dark:bg-yellow-950/20">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium text-yellow-700 dark:text-yellow-400">
              Moderate Risk
            </CardTitle>
            <TrendingUpIcon className="h-4 w-4 text-yellow-500" />
          </CardHeader>
          <CardContent>
            {statsLoading ? (
              <Skeleton className="h-8 w-16" />
            ) : (
              <div className="text-2xl font-bold text-yellow-700 dark:text-yellow-400">
                {stats?.moderateRisk || 0}
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Active Alerts</CardTitle>
            <NotificationsIcon className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            {statsLoading ? (
              <Skeleton className="h-8 w-16" />
            ) : (
              <div className="text-2xl font-bold">
                {stats?.activeAlerts || 0}
              </div>
            )}
            {stats?.unacknowledgedAlerts ? (
              <p className="text-xs text-muted-foreground mt-1">
                {stats.unacknowledgedAlerts} unacknowledged
              </p>
            ) : null}
          </CardContent>
        </Card>
      </div>

      {/* Main Content Tabs */}
      <Tabs defaultValue="at-risk" className="space-y-4">
        <TabsList>
          <TabsTrigger value="at-risk">At-Risk Students</TabsTrigger>
          <TabsTrigger value="alerts">
            Alerts
            {stats?.unacknowledgedAlerts ? (
              <Badge variant="destructive" className="ml-2">
                {stats.unacknowledgedAlerts}
              </Badge>
            ) : null}
          </TabsTrigger>
        </TabsList>

        <TabsContent value="at-risk" className="space-y-4">
          <div className="flex items-center gap-4">
            <Select
              value={selectedRiskLevel}
              onValueChange={(v) =>
                setSelectedRiskLevel(v as RiskLevel | "all")
              }
            >
              <SelectTrigger className="w-[180px]">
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
          </div>

          {scoresLoading ? (
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              {[...Array(6)].map((_, i) => (
                <Skeleton key={i} className="h-48" />
              ))}
            </div>
          ) : riskScores?.length === 0 ? (
            <Alert>
              <CheckCircleIcon className="h-4 w-4" />
              <AlertTitle>No At-Risk Students</AlertTitle>
              <AlertDescription>
                {selectedRiskLevel === "all"
                  ? "No students have been identified as at-risk. Run a recalculation to update risk scores."
                  : `No students with ${selectedRiskLevel} risk level found.`}
              </AlertDescription>
            </Alert>
          ) : (
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              {riskScores?.map((score) => (
                <StudentRiskCard key={score.id} score={score} />
              ))}
            </div>
          )}
        </TabsContent>

        <TabsContent value="alerts" className="space-y-4">
          {alertsLoading ? (
            <div className="space-y-4">
              {[...Array(5)].map((_, i) => (
                <Skeleton key={i} className="h-24" />
              ))}
            </div>
          ) : alerts?.length === 0 ? (
            <Alert>
              <CheckCircleIcon className="h-4 w-4" />
              <AlertTitle>No Active Alerts</AlertTitle>
              <AlertDescription>
                All alerts have been resolved or dismissed.
              </AlertDescription>
            </Alert>
          ) : (
            <ScrollArea className="h-[600px]">
              <div className="space-y-4 pr-4">
                {alerts?.map((alert) => (
                  <Card key={alert.id}>
                    <CardHeader className="pb-2">
                      <div className="flex items-start justify-between">
                        <div className="flex items-center gap-2">
                          <WarningIcon
                            className={cn(
                              "h-5 w-5",
                              alert.severity === "critical" && "text-red-500",
                              alert.severity === "warning" && "text-orange-500",
                              alert.severity === "info" && "text-blue-500"
                            )}
                          />
                          <div>
                            <CardTitle className="text-base">
                              {alert.title}
                            </CardTitle>
                            <CardDescription>
                              {alert.student?.first_name}{" "}
                              {alert.student?.last_name}
                              {alert.student?.class?.name &&
                                ` • ${alert.student.class.name}`}
                            </CardDescription>
                          </div>
                        </div>
                        <Badge
                          variant={
                            alert.status === "acknowledged"
                              ? "secondary"
                              : "destructive"
                          }
                        >
                          {alert.status}
                        </Badge>
                      </div>
                    </CardHeader>
                    <CardContent>
                      <p className="text-sm text-muted-foreground mb-4">
                        {alert.description}
                      </p>
                      <div className="flex items-center justify-between">
                        <span className="text-xs text-muted-foreground">
                          {formatDistanceToNow(new Date(alert.created_at), {
                            addSuffix: true,
                          })}
                        </span>
                        <div className="flex gap-2">
                          {alert.status === "active" && (
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => acknowledgeAlert.mutate(alert.id)}
                              disabled={acknowledgeAlert.isPending}
                            >
                              <VisibilityIcon className="h-4 w-4 mr-1" />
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
                                <CheckCircleIcon className="h-4 w-4 mr-1" />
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
                            <CancelIcon className="h-4 w-4" />
                          </Button>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            </ScrollArea>
          )}
        </TabsContent>
      </Tabs>

      {/* Risk Level Legend */}
      <Card>
        <CardHeader>
          <CardTitle className="text-sm">Risk Level Guide</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex flex-wrap gap-6 text-sm">
            <div className="flex items-center gap-2">
              <div className="w-3 h-3 rounded-full bg-red-500" />
              <span>
                <strong>Critical (75-100)</strong>: Immediate intervention
                required
              </span>
            </div>
            <div className="flex items-center gap-2">
              <div className="w-3 h-3 rounded-full bg-orange-500" />
              <span>
                <strong>High (50-74)</strong>: Close monitoring needed
              </span>
            </div>
            <div className="flex items-center gap-2">
              <div className="w-3 h-3 rounded-full bg-yellow-500" />
              <span>
                <strong>Moderate (25-49)</strong>: Some concerns present
              </span>
            </div>
            <div className="flex items-center gap-2">
              <div className="w-3 h-3 rounded-full bg-green-500" />
              <span>
                <strong>Low (0-24)</strong>: On track
              </span>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

// ============================================
// Sub-components
// ============================================

function StudentRiskCard({ score }: { score: StudentRiskScore }) {
  const metrics = score.metrics || {};

  return (
    <Card>
      <CardHeader className="pb-2">
        <div className="flex items-center justify-between">
          <div>
            <CardTitle className="text-base">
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
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Overall Risk Score */}
        <div>
          <div className="flex items-center justify-between text-sm mb-1">
            <span>Overall Risk</span>
            <span className="font-medium">
              {Math.round(score.overall_risk_score)}%
            </span>
          </div>
          <Progress value={score.overall_risk_score} className="h-2" />
        </div>

        {/* Individual Risk Factors */}
        <div className="grid grid-cols-3 gap-2 text-xs">
          <div className="text-center">
            <CalendarTodayIcon className="h-4 w-4 mx-auto mb-1 text-muted-foreground" />
            <div className="font-medium">
              {Math.round(score.attendance_risk)}%
            </div>
            <div className="text-muted-foreground">Attendance</div>
          </div>
          <div className="text-center">
            <SchoolIcon className="h-4 w-4 mx-auto mb-1 text-muted-foreground" />
            <div className="font-medium">{Math.round(score.grade_risk)}%</div>
            <div className="text-muted-foreground">Grades</div>
          </div>
          <div className="text-center">
            <AssignmentIcon className="h-4 w-4 mx-auto mb-1 text-muted-foreground" />
            <div className="font-medium">
              {Math.round(score.assignment_risk)}%
            </div>
            <div className="text-muted-foreground">Assignments</div>
          </div>
        </div>

        {/* Key Metrics */}
        <div className="text-xs text-muted-foreground border-t pt-2">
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
        </div>

        <Button variant="outline" size="sm" className="w-full">
          <VisibilityIcon className="h-4 w-4 mr-2" />
          View Student Profile
        </Button>
      </CardContent>
    </Card>
  );
}
