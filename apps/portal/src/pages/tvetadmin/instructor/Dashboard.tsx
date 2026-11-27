import { useState } from "react";
import { useNavigate } from "react-router-dom";
import AccessTimeIcon from "@mui/icons-material/AccessTime";
import AssignmentTurnedInIcon from "@mui/icons-material/AssignmentTurnedIn";
import BuildIcon from "@mui/icons-material/Build";
import CalendarTodayIcon from "@mui/icons-material/CalendarToday";
import CancelIcon from "@mui/icons-material/Cancel";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import DescriptionIcon from "@mui/icons-material/Description";

import MenuBookIcon from "@mui/icons-material/MenuBook";
import PeopleIcon from "@mui/icons-material/People";

import { useAuth } from "@/contexts/AuthContext";
import { useTVETInstructorUnits, useTVETPendingAssessments, useInstructorPendingLogbooks, useInstructorTraineeCount } from "@/hooks/useTvet";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ErrorState } from "@/components/shared/ErrorState";

import Box from "@mui/material/Box";

export default function InstructorDashboard() {
  // `tenantId` is not a member of AuthContext — the destructure yielded
  // `undefined`, every `enabled: !!tenantId` query stayed disabled, and the
  // tiles rendered 0 with no spinner and no error. The context exposes
  // getCurrentTenantId().
  const { user, getCurrentTenantId } = useAuth();
  const tenantId = getCurrentTenantId() ?? undefined;
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState("units");

  // Use hooks instead of inline queries
  const { data: myUnits, isLoading: unitsLoading, error: unitsError, refetch: refetchUnits } = useTVETInstructorUnits(tenantId, user?.id);
  const { data: pendingAssessments, error: assessmentsError, refetch: refetchAssessments } = useTVETPendingAssessments(tenantId, user?.id);
  const { data: pendingLogbooks, error: logbooksError, refetch: refetchLogbooks } = useInstructorPendingLogbooks(tenantId);
  const { data: traineeCount, error: traineesError, refetch: refetchTrainees } = useInstructorTraineeCount(tenantId, user?.id);

  const readError = unitsError || assessmentsError || logbooksError || traineesError;
  // INV-TRUTH-001: failed instructor reads are not zero units, trainees,
  // pending assessments/logbooks, or a genuinely empty assignment list.
  if (readError) return <ErrorState error={readError} title="Failed to load instructor dashboard"
    retry={() => void Promise.all([refetchUnits(), refetchAssessments(), refetchLogbooks(), refetchTrainees()])} />;

  const statCards = [
    { label: "My Units", value: myUnits?.length || 0, icon: MenuBookIcon, color: "info.main" },
    { label: "My Trainees", value: traineeCount || 0, icon: PeopleIcon, color: "success.main" },
    { label: "Pending Assessments", value: pendingAssessments || 0, icon: AssignmentTurnedInIcon, color: "warning.main" },
    { label: "Logbooks to Review", value: pendingLogbooks || 0, icon: DescriptionIcon, color: "secondary.main" },
  ];

  return (
    <Box sx={{ maxWidth: 'lg', mx: 'auto', px: 2, p: 3, display: 'flex', flexDirection: 'column', gap: 3 }}>
      {/* Header */}
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
        <div>
          <Box component="h1" sx={{ fontSize: '1.875rem', fontWeight: 700, letterSpacing: '-0.015em' }}>Instructor Dashboard</Box>
          <Box component="p" sx={{ color: 'text.secondary' }}>
            Manage your competency units and trainee assessments
          </Box>
        </div>
        <Box sx={{ display: 'flex', gap: 1 }}>
          <Button variant="outline" disabled title="Workshop scheduling coming soon" aria-label="Workshop Schedule (coming soon)">
            <CalendarTodayIcon sx={{ mr: 1, height: 16, width: 16 }} />
            Workshop Schedule
          </Button>
          <Button onClick={() => void navigate("/tvet/assessments")}>
            <AssignmentTurnedInIcon sx={{ mr: 1, height: 16, width: 16 }} />
            Assess Trainee
          </Button>
        </Box>
      </Box>

      {/* Stats Grid */}
      <Box sx={{ gridTemplateColumns: { lg: 'repeat(4, 1fr)' } ,  display: 'grid', gap: 2 }}>
        {statCards.map((stat) => (
          <Card key={stat.label}>
            <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
              <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>{stat.label}</CardTitle>
              <stat.icon sx={{ fontSize: 16, color: stat.color }} />
            </CardHeader>
            <CardContent>
              <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{stat.value}</Box>
            </CardContent>
          </Card>
        ))}
      </Box>

      {/* Main Content */}
      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList>
          <TabsTrigger value="units">My Units</TabsTrigger>
          <TabsTrigger value="assessments">Assessments</TabsTrigger>
          <TabsTrigger value="logbooks">Logbook Review</TabsTrigger>
          <TabsTrigger value="workshop">Workshop</TabsTrigger>
        </TabsList>

        <TabsContent value="units" sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          {unitsLoading ? (
            <Card>
              <CardContent sx={{ py: 4, textAlign: 'center' }}>Loading units...</CardContent>
            </Card>
          ) : myUnits && myUnits.length > 0 ? (
            <Box sx={{ gridTemplateColumns: { lg: 'repeat(3, 1fr)' } ,  display: 'grid', gap: 2 }}>
              {myUnits.map((assignment) => (
                <Card key={assignment.id} sx={{ transition: 'box-shadow .2s', '&:hover': { boxShadow: 3 } }}>
                  <CardHeader>
                    <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                      <div>
                        <CardTitle sx={{ fontSize: '1.125rem' }}>
                          {assignment.unit_title || "Unit"}
                        </CardTitle>
                        <CardDescription>
                          {assignment.unit_code || "N/A"}
                        </CardDescription>
                      </div>
                      {assignment.is_core && (
                        <Badge>Core</Badge>
                      )}
                    </Box>
                  </CardHeader>
                  <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                    <div>
                      <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary', mb: 1 }}>
                        {assignment.description?.substring(0, 100) || "No description"}...
                      </Box>
                    </div>

                    {/* Quick Stats */}
                    <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 1, textAlign: 'center' }}>
                      <Box sx={{ p: 1, bgcolor: 'action.hover', borderRadius: 1 }}>
                        <Box component="p" sx={{ fontSize: '1.125rem', fontWeight: 700 }}>-</Box>
                        <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>Trainees</Box>
                      </Box>
                      <Box sx={{ p: 1, bgcolor: 'action.hover', borderRadius: 1 }}>
                        <Box component="p" sx={{ fontSize: '1.125rem', fontWeight: 700 }}>-</Box>
                        <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>Passed</Box>
                      </Box>
                      <Box sx={{ p: 1, bgcolor: 'action.hover', borderRadius: 1 }}>
                        <Box component="p" sx={{ fontSize: '1.125rem', fontWeight: 700 }}>-</Box>
                        <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>Pending</Box>
                      </Box>
                    </Box>

                    <Button variant="outline" sx={{ width: '100%' }} onClick={() => void navigate("/tvet/assessments")}>
                      <PeopleIcon sx={{ mr: 1, height: 16, width: 16 }} />
                      View Trainees
                    </Button>
                  </CardContent>
                </Card>
              ))}
            </Box>
          ) : (
            <Card>
              <CardContent sx={{ py: 6, textAlign: 'center' }}>
                <MenuBookIcon sx={{ height: 64, width: 64, mx: 'auto', mb: 2, opacity: 0.5 }} />
                <Box component="h3" sx={{ fontSize: '1.125rem', fontWeight: 500, mb: 1 }}>No Units Assigned</Box>
                <Box component="p" sx={{ color: 'text.secondary' }}>
                  You don't have any competency units assigned yet.
                </Box>
              </CardContent>
            </Card>
          )}
        </TabsContent>

        <TabsContent value="assessments">
          <Card>
            <CardHeader>
              <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                <AssignmentTurnedInIcon sx={{ height: 20, width: 20 }} />
                Competency Assessments
              </CardTitle>
              <CardDescription>Assess trainee competencies</CardDescription>
            </CardHeader>
            <CardContent>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                <Box sx={{ gridTemplateColumns: { md: 'repeat(3, 1fr)' } ,  display: 'grid', gap: 2 }}>
                  <Button variant="outline" sx={{ height: 80, flexDirection: 'column' }} onClick={() => void navigate("/tvet/assessments")}>
                    <AccessTimeIcon sx={{ height: 24, width: 24, mb: 1, color: 'warning.main' }} />
                    <span>Pending ({pendingAssessments || 0})</span>
                  </Button>
                  <Button variant="outline" sx={{ height: 80, flexDirection: 'column' }} onClick={() => void navigate("/tvet/assessments")}>
                    <CheckCircleIcon sx={{ height: 24, width: 24, mb: 1, color: 'success.main' }} />
                    <span>Completed</span>
                  </Button>
                  <Button variant="outline" sx={{ height: 80, flexDirection: 'column' }} onClick={() => void navigate("/tvet/assessments")}>
                    <CancelIcon sx={{ height: 24, width: 24, mb: 1, color: 'error.main' }} />
                    <span>Failed</span>
                  </Button>
                </Box>
                <Box component="p" sx={{ color: 'text.secondary' }}>
                  Select a unit from "My Units" to assess trainees.
                </Box>
              </Box>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="logbooks">
          <Card>
            <CardHeader>
              <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                <DescriptionIcon sx={{ height: 20, width: 20 }} />
                Logbook Review
              </CardTitle>
              <CardDescription>Review trainee attachment logbooks</CardDescription>
            </CardHeader>
            <CardContent>
              {pendingLogbooks && pendingLogbooks > 0 ? (
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                  <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', p: 2, border: 1, borderColor: 'divider', borderRadius: '8px', bgcolor: 'yellow.50' }}>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
                      <AccessTimeIcon sx={{ height: 24, width: 24, color: 'warning.main' }} />
                      <div>
                        <Box component="p" sx={{ fontWeight: 500 }}>{pendingLogbooks} logbook entries pending review</Box>
                        <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                          Supervisor-approved entries awaiting your verification
                        </Box>
                      </div>
                    </Box>
                    <Button disabled title="Logbook review coming soon" aria-label="Review Now (coming soon)">Review Now</Button>
                  </Box>
                </Box>
              ) : (
                <Box sx={{ textAlign: 'center', py: 4, color: 'text.secondary' }}>
                  <CheckCircleIcon sx={{ height: 48, width: 48, mx: 'auto', mb: 1, color: 'success.main' }} />
                  <p>All logbooks reviewed!</p>
                  <Box component="p" sx={{ fontSize: '0.875rem' }}>No pending logbook entries</Box>
                </Box>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="workshop">
          <Card>
            <CardHeader>
              <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                <BuildIcon sx={{ height: 20, width: 20 }} />
                Workshop Schedule
              </CardTitle>
              <CardDescription>Practical session schedule and equipment</CardDescription>
            </CardHeader>
            <CardContent>
              <Box sx={{ textAlign: 'center', py: 4, color: 'text.secondary' }}>
                <CalendarTodayIcon sx={{ height: 48, width: 48, mx: 'auto', mb: 1, opacity: 0.5 }} />
                {/* <p>Workshop scheduling coming soon</p> */}
              </Box>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </Box>
  );
}
