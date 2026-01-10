/**
 * Onboarding Status Tracker
 * Platform Admin - Track tenant onboarding progress
 */

import CircularProgress from "@mui/material/CircularProgress";
import { ErrorState } from "@/components/shared/ErrorState";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import PendingIcon from "@mui/icons-material/Pending";
import ErrorIcon from "@mui/icons-material/Error";
import EmailIcon from "@mui/icons-material/Email";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { useToast } from "@/hooks/useToast";
import { DashboardLayout } from "@/components/DashboardLayout";
import { formatDistanceToNow } from "date-fns";
import { useOnboardingStatus, type OnboardingStep, type TenantOnboarding } from "@/hooks/usePlatform";
import { useTranslation } from "react-i18next";

const ONBOARDING_STEPS = [
  { id: "profile", name: "Complete Profile" },
  { id: "add_staff", name: "Add Staff Members" },
  { id: "add_students", name: "Add Students" },
  { id: "configure_classes", name: "Configure Classes" },
  { id: "setup_billing", name: "Setup Billing" },
  { id: "first_login", name: "First Admin Login" },
];

export default function OnboardingStatusTracker() {
  const { t } = useTranslation('pages');
  const { toast, error: toastError } = useToast();

  // Use hook instead of inline query
  const { data: onboardingData, isLoading, error: onboardingDataError } = useOnboardingStatus();

  const completeCount = onboardingData?.filter(t => t.status === "complete").length || 0;
  const inProgressCount = onboardingData?.filter(t => t.status === "in_progress").length || 0;
  const stalledCount = onboardingData?.filter(t => t.status === "stalled").length || 0;

  const handleSendReminder = (tenantName: string) => {
    toast({ title: `Reminder sent to ${tenantName}` });
  };

  if (isLoading) {
    return (
      <DashboardLayout>
        <div className="flex items-center justify-center min-h-[400px]">
          <CircularProgress className="h-8 w-8 animate-spin" />
        </div>
      </DashboardLayout>
    );
  }


  // Error state
  if (error) {
    return (
      <ErrorState
        error={error}
        title="Failed to load"
        message="Please try again or contact support."
      />
    );
  }
  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div>
          <h1 className="text-3xl font-bold">Onboarding Status</h1>
          <p className="text-muted-foreground">
            Track tenant setup progress and identify those needing help
          </p>
        </div>

        {/* Stats */}
        <div className="grid gap-4 md:grid-cols-4">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Total Tenants</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{onboardingData?.length || 0}</div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Complete</CardTitle>
              <CheckCircleIcon className="h-4 w-4 text-green-600" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-green-600">{completeCount}</div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">In Progress</CardTitle>
              <PendingIcon className="h-4 w-4 text-yellow-600" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-yellow-600">{inProgressCount}</div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Stalled</CardTitle>
              <ErrorIcon className="h-4 w-4 text-red-600" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-red-600">{stalledCount}</div>
            </CardContent>
          </Card>
        </div>

        {/* Onboarding Table */}
        <Card>
          <CardHeader>
            <CardTitle>Tenant Onboarding</CardTitle>
            <CardDescription>Setup progress for each tenant</CardDescription>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Tenant</TableHead>
                  <TableHead>Progress</TableHead>
                  <TableHead>Steps Completed</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Signed Up</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {onboardingData?.map((tenant) => (
                  <TableRow key={tenant.tenant_id}>
                    <TableCell className="font-medium">{tenant.tenant_name}</TableCell>
                    <TableCell>
                      <div className="flex items-center gap-2 w-32">
                        <Progress value={tenant.completion_percent} className="h-2" />
                        <span className="text-sm text-muted-foreground">{tenant.completion_percent}%</span>
                      </div>
                    </TableCell>
                    <TableCell>
                      <div className="flex flex-wrap gap-1">
                        {tenant.steps.map((step) => (
                          <Badge
                            key={step.id}
                            variant={step.completed ? "default" : "outline"}
                            className={`text-xs ${!step.completed ? "opacity-50" : ""}`}
                          >
                            {step.completed ? "✓" : "○"} {step.name.split(" ")[0]}
                          </Badge>
                        ))}
                      </div>
                    </TableCell>
                    <TableCell>
                      <Badge
                        variant={
                          tenant.status === "complete" ? "default" :
                          tenant.status === "in_progress" ? "secondary" : "destructive"
                        }
                      >
                        {tenant.status.replace("_", " ")}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-sm text-muted-foreground">
                      {formatDistanceToNow(new Date(tenant.created_at), { addSuffix: true })}
                    </TableCell>
                    <TableCell className="text-right">
                      {tenant.status !== "complete" && (
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => handleSendReminder(tenant.tenant_name)}
                        >
                          <EmailIcon className="h-4 w-4 mr-1" />
                          Remind
                        </Button>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      </div>
    </DashboardLayout>
  );
}
