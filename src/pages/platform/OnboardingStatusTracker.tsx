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
import Box from "@mui/material/Box";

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
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '400px' }}>
          <CircularProgress sx={{ height: 32, width: 32, animation: 'spin 1s linear infinite' }} />
        </Box>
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
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
        <div>
          <Box component="h1" sx={{ fontSize: '1.875rem', fontWeight: 700 }}>Onboarding Status</Box>
          <Box component="p" sx={{ color: 'text.secondary' }}>
            Track tenant setup progress and identify those needing help
          </Box>
        </div>

        {/* Stats */}
        <Box sx={{ gridTemplateColumns: { md: 'repeat(4, 1fr)' } ,  display: 'grid', gap: 2 }}>
          <Card>
            <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
              <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Total Tenants</CardTitle>
            </CardHeader>
            <CardContent>
              <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{onboardingData?.length || 0}</Box>
            </CardContent>
          </Card>
          <Card>
            <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
              <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Complete</CardTitle>
              <CheckCircleIcon sx={{ height: 16, width: 16, color: 'success.main' }} />
            </CardHeader>
            <CardContent>
              <Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'green.600' }}>{completeCount}</Box>
            </CardContent>
          </Card>
          <Card>
            <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
              <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>In Progress</CardTitle>
              <PendingIcon sx={{ height: 16, width: 16, color: 'warning.main' }} />
            </CardHeader>
            <CardContent>
              <Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'yellow.600' }}>{inProgressCount}</Box>
            </CardContent>
          </Card>
          <Card>
            <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
              <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Stalled</CardTitle>
              <ErrorIcon sx={{ height: 16, width: 16, color: 'error.main' }} />
            </CardHeader>
            <CardContent>
              <Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'red.600' }}>{stalledCount}</Box>
            </CardContent>
          </Card>
        </Box>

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
                  <TableHead sx={{ textAlign: 'right' }}>Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {onboardingData?.map((tenant) => (
                  <TableRow key={tenant.tenant_id}>
                    <TableCell sx={{ fontWeight: 500 }}>{tenant.tenant_name}</TableCell>
                    <TableCell>
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, width: '128px' }}>
                        <Progress value={tenant.completion_percent} sx={{ height: 8 }} />
                        <Box component="span" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>{tenant.completion_percent}%</Box>
                      </Box>
                    </TableCell>
                    <TableCell>
                      <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.5 }}>
                        {tenant.steps.map((step) => (
                          <Badge
                            key={step.id}
                            variant={step.completed ? "default" : "outline"}
                            className={`text-xs ${!step.completed ? "opacity-50" : ""}`}
                          >
                            {step.completed ? "✓" : "○"} {step.name.split(" ")[0]}
                          </Badge>
                        ))}
                      </Box>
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
                    <TableCell sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                      {formatDistanceToNow(new Date(tenant.created_at), { addSuffix: true })}
                    </TableCell>
                    <TableCell sx={{ textAlign: 'right' }}>
                      {tenant.status !== "complete" && (
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => handleSendReminder(tenant.tenant_name)}
                        >
                          <EmailIcon sx={{ height: 16, width: 16, mr: 0.5 }} />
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
      </Box>
    </DashboardLayout>
  );
}
