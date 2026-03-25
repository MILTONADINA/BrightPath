/**
 * Parent Home Dashboard
 * Comprehensive dashboard for parents with child data
 * Matches specification: Child selector (if multiple), fee summary, academic performance, attendance, communications, events
 */

import { useState } from "react";
import ArrowForwardIcon from "@mui/icons-material/ArrowForward";
import AssignmentTurnedInIcon from "@mui/icons-material/AssignmentTurnedIn";
import AttachMoneyIcon from "@mui/icons-material/AttachMoney";
import ChatIcon from "@mui/icons-material/Chat";
import DescriptionIcon from "@mui/icons-material/Description";
import DownloadIcon from "@mui/icons-material/Download";
import PersonIcon from "@mui/icons-material/Person";
import TrendingUpIcon from "@mui/icons-material/TrendingUp";
import { useQuery } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { PageHeader } from "@/components/shared/PageHeader";
import { LoadingSpinner } from "@/components/shared/LoadingSpinner";
import { ErrorState } from "@/components/shared/ErrorState";
import { useAuth } from "@/contexts/AuthContext";
import { studentPortalService } from "@/lib/api/student-portal";
import { useChildrenForParent } from "@/hooks/useStudents";
import { useUnreadMessages } from "@/hooks/useCommunication";
import { useStudentAcademicPerformance } from "@/hooks/useGrades";
import { useStudentUpcomingEvents } from "@/hooks/useCalendarEvents";
import { useStudentFeeSummaryDashboard } from "@/hooks/useStudents";
import { useStudentAttendanceStats } from "@/hooks/useAttendanceStats";
import { formatCurrency } from "@/lib/utils";
import { format } from "date-fns";
import Box from "@mui/material/Box";

interface ChildData {
  id: string;
  name: string;
  admissionNumber: string;
  class: string;
  profileId: string;
}

export default function ParentHome() {
  const navigate = useNavigate();
  const { profile } = useAuth();
  const [selectedChildId, setSelectedChildId] = useState<string | null>(null);

  // Get parent's children using the new hook
  const { data: childrenData, isLoading: childrenLoading } = useChildrenForParent(profile?.id || "");

  // Transform to ChildData format
  type StudentWithProfile = {
    id: string;
    admission_number?: string | null;
    profiles?: {
      id?: string;
      full_name?: string | null;
    } | null;
    enrollments?: Array<{
      id?: string;
      class_id?: string | null;
      classes?: {
        name?: string | null;
      } | null;
    }> | null;
  };
  const children: ChildData[] = childrenData?.map((s: StudentWithProfile) => ({
    id: s.id,
    name: s.profiles?.full_name || "Unknown",
    admissionNumber: s.admission_number || "",
    class: s.enrollments?.[0]?.classes?.name || "Not assigned",
    profileId: s.profiles?.id || "",
  })) || [];

  // Auto-select first child if only one
  const selectedChild = children?.find(c => c.id === selectedChildId) || children?.[0];
  const effectiveChildId = selectedChildId || (children && children.length > 0 ? children[0].id : null);

  // Get current term for academic performance
  const { data: currentTerm } = useQuery({
    queryKey: ["current-term", profile?.school_id],
    queryFn: async () => {
      if (!profile?.tenant_id) return null;
      const terms = await studentPortalService.getTerms(profile.tenant_id);
      return terms.find(t => t.is_current) || null;
    },
    enabled: !!profile?.tenant_id,
  });

  // Disable queries if no child selected
  const hasChildSelected = !!effectiveChildId;

  // Use new hooks for parent dashboard data (only if we have a child selected)
  const { data: feeSummaryData, isLoading: feeLoading, error: feeError } = useStudentFeeSummaryDashboard(effectiveChildId || "");
  const { data: academicPerformance, isLoading: academicLoading, error: academicError } = useStudentAcademicPerformance(
    effectiveChildId || "",
    currentTerm?.id || ""
  );
  const { data: attendanceStats, isLoading: attendanceLoading, error: attendanceError } = useStudentAttendanceStats(effectiveChildId || "");
  const { data: unreadMessages, isLoading: messagesLoading, error: messagesError } = useUnreadMessages(profile?.id || "", effectiveChildId || undefined);
  const { data: upcomingEvents, isLoading: eventsLoading, error: eventsError } = useStudentUpcomingEvents(effectiveChildId || "", 3);

  // Transform fee summary to match expected format
  const feeSummary = feeSummaryData ? {
    totalOwed: feeSummaryData.totalInvoiced,
    totalPaid: feeSummaryData.totalPaid,
    balance: feeSummaryData.totalOutstanding,
    invoices: [],
  } : { totalOwed: 0, totalPaid: 0, balance: 0, invoices: [] };

  // Transform attendance stats
  const attendanceSummary = attendanceStats ? {
    present: attendanceStats.present || 0,
    absent: attendanceStats.absent || 0,
    late: attendanceStats.late || 0,
    rate: attendanceStats.attendanceRate || 0,
  } : { present: 0, absent: 0, late: 0, rate: 0 };

  // Transform recent communications from unread messages
  const recentCommunications = unreadMessages?.map(msg => ({
    id: msg.id,
    subject: msg.subject || "No subject",
    channel: msg.type,
    status: "unread",
    created_at: msg.created_at,
    sender_id: "",
    profiles: { full_name: msg.sender_name },
  })) || [];

  // Show header immediately to prevent test flakiness - don't block on loading
  // Check for critical errors
  const criticalError = !childrenLoading && !childrenData && !children;

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <PageHeader
        title="Parent Dashboard"
        description="Track your child's progress"
      />

      {criticalError && (
        <ErrorState
          title="Failed to load dashboard"
          message="We couldn't load your children's information. Please try again."
          retry={() => window.location.reload()}
        />
      )}

      {childrenLoading && !childrenData && (
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', py: 6 }}>
          <LoadingSpinner />
        </Box>
      )}

      {!children || children.length === 0 ? (
        !childrenLoading && (
          <Card>
            <CardContent sx={{ py: 6, textAlign: 'center' }}>
              <PersonIcon sx={{ height: 48, width: 48, mx: 'auto', mb: 2, opacity: 0.5 }} />
              <Box component="p" sx={{ color: 'text.secondary', mb: 2 }}>
                No children linked to your account
              </Box>
              <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                Please contact the school to link your child's account to your parent profile.
              </Box>
            </CardContent>
          </Card>
        )
      ) : (
        <>
          {/* Child Selector (if multiple children) */}
          {children.length > 1 && (
            <Card>
              <CardHeader>
                <CardTitle>Select Child</CardTitle>
              </CardHeader>
              <CardContent>
                <Tabs value={selectedChildId || children[0].id} onValueChange={setSelectedChildId}>
                  <TabsList sx={{ display: 'grid', width: '100%' }} style={{ gridTemplateColumns: `repeat(${children.length}, 1fr)` }}>
                    {children.map((child) => (
                      <TabsTrigger key={child.id} value={child.id}>
                        {child.name}
                      </TabsTrigger>
                    ))}
                  </TabsList>
                </Tabs>
              </CardContent>
            </Card>
          )}

          {selectedChild && (
            <>
              {/* Student Profile Card */}
              <Card>
                <CardHeader>
                  <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                    <div>
                      <CardTitle>{selectedChild.name}</CardTitle>
                      <CardDescription>
                        {selectedChild.class} • Admission: {selectedChild.admissionNumber}
                      </CardDescription>
                    </div>
                    <Badge variant="outline">{academicPerformance?.termName || "Current Term"}</Badge>
                  </Box>
                </CardHeader>
              </Card>

              {/* Key Metrics */}
              <Box sx={{ gridTemplateColumns: { lg: 'repeat(4, 1fr)' } ,  display: 'grid', gap: 2 }}>
                <Card className="hover:bg-accent/50" sx={{ cursor: 'pointer', transition: 'color 150ms, background-color 150ms' }} onClick={() => navigate("/parent/child-fees")}>
                  <CardHeader sx={{ display: 'flex', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', pb: 1 }}>
                    <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500, color: 'text.secondary' }}>Fee Summary</CardTitle>
                    <AttachMoneyIcon className={`h-5 w-5 ${feeSummary && feeSummary.balance > 0 ? "text-destructive" : "text-success"}`} />
                  </CardHeader>
                  <CardContent>
                    <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>
                      {formatCurrency(feeSummary?.balance || 0)}
                    </Box>
                    <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary', mt: 0.5 }}>
                      {feeSummary && feeSummary.balance === 0 ? "Fully paid" : "Outstanding balance"}
                    </Box>
                  </CardContent>
                </Card>

                <Card className="hover:bg-accent/50" sx={{ cursor: 'pointer', transition: 'color 150ms, background-color 150ms' }} onClick={() => navigate("/parent/child-grades")}>
                  <CardHeader sx={{ display: 'flex', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', pb: 1 }}>
                    <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500, color: 'text.secondary' }}>Academic Performance</CardTitle>
                    <TrendingUpIcon sx={{ height: 20, width: 20, color: 'primary.main' }} />
                  </CardHeader>
                  <CardContent>
                    {academicPerformance ? (
                      <>
                        <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>
                          {academicPerformance.average}%
                        </Box>
                        <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary', mt: 0.5 }}>
                          Grade: {academicPerformance.grade}
                        </Box>
                      </>
                    ) : (
                      <>
                        <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>N/A</Box>
                        <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary', mt: 0.5 }}>No grades available yet</Box>
                      </>
                    )}
                  </CardContent>
                </Card>

                <Card className="hover:bg-accent/50" sx={{ cursor: 'pointer', transition: 'color 150ms, background-color 150ms' }} onClick={() => navigate("/parent/child-attendance")}>
                  <CardHeader sx={{ display: 'flex', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', pb: 1 }}>
                    <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500, color: 'text.secondary' }}>Attendance</CardTitle>
                    <AssignmentTurnedInIcon sx={{ height: 20, width: 20, color: 'success.main' }} />
                  </CardHeader>
                  <CardContent>
                    <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{attendanceSummary?.rate || 0}%</Box>
                    <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary', mt: 0.5 }}>
                      Present: {attendanceSummary?.present || 0} | Absent: {attendanceSummary?.absent || 0}
                    </Box>
                  </CardContent>
                </Card>

                <Card className="hover:bg-accent/50" sx={{ cursor: 'pointer', transition: 'color 150ms, background-color 150ms' }} onClick={() => navigate("/parent/messages")}>
                  <CardHeader sx={{ display: 'flex', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', pb: 1 }}>
                    <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500, color: 'text.secondary' }}>Unread Messages</CardTitle>
                    <ChatIcon className="text-accent" sx={{ height: 20, width: 20 }} />
                  </CardHeader>
                  <CardContent>
                    <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>
                      {recentCommunications?.filter((c: { status?: string }) => c.status !== "read").length || 0}
                    </Box>
                    <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary', mt: 0.5 }}>Recent communications</Box>
                  </CardContent>
                </Card>
              </Box>

              {/* Fee Summary Detail */}
              <Card>
                <CardHeader>
                  <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                    <div>
                      <CardTitle>Fee Summary</CardTitle>
                      <CardDescription>Current term fees and payment status</CardDescription>
                    </div>
                    {feeSummary && feeSummary.balance > 0 && (
                      <Button onClick={() => navigate(`/parent/child-fees?child=${effectiveChildId}`)}>
                        Pay Now
                      </Button>
                    )}
                  </Box>
                </CardHeader>
                <CardContent>
                  <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                    <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                      <Box component="span" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>Total Fees</Box>
                      <Box component="span" sx={{ fontWeight: 500 }}>{formatCurrency(feeSummary?.totalOwed || 0)}</Box>
                    </Box>
                    <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                      <Box component="span" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>Paid</Box>
                      <Box component="span" sx={{ fontWeight: 500, color: 'success.main' }}>{formatCurrency(feeSummary?.totalPaid || 0)}</Box>
                    </Box>
                    <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', pt: 1, borderTop: 1, borderColor: 'divider' }}>
                      <Box component="span" sx={{ fontWeight: 500 }}>Balance Due</Box>
                      <span className={`font-bold text-lg ${feeSummary && feeSummary.balance > 0 ? "text-destructive" : "text-success"}`}>
                        {formatCurrency(feeSummary?.balance || 0)}
                      </span>
                    </Box>
                    {feeSummary && feeSummary.invoices.length > 0 && (
                      <Button
                        variant="outline"
                        sx={{ width: '100%', mt: 2 }}
                        onClick={() => navigate(`/parent/child-fees?child=${effectiveChildId}`)}
                      >
                        View All Invoices <ArrowForwardIcon sx={{ ml: 1, height: 16, width: 16 }} />
                      </Button>
                    )}
                  </Box>
                </CardContent>
              </Card>

              {/* Academic Performance */}
              <Card>
                <CardHeader>
                  <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                    <div>
                      <CardTitle>Academic Performance</CardTitle>
                      <CardDescription>Latest report card and grades</CardDescription>
                    </div>
                    {academicPerformance && (
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => navigate(`/parent/child-grades?child=${effectiveChildId}`)}
                      >
                        <DownloadIcon sx={{ height: 16, width: 16, mr: 1 }} />
                        Download Report Card
                      </Button>
                    )}
                  </Box>
                </CardHeader>
                <CardContent>
                  {academicPerformance ? (
                    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', p: 2, bgcolor: 'action.hover', borderRadius: '8px' }}>
                        <div>
                          <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>Term Average</Box>
                          <Box component="p" sx={{ fontSize: '1.875rem', fontWeight: 700 }}>{academicPerformance.average}%</Box>
                        </div>
                        <Box sx={{ textAlign: 'right' }}>
                          <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>Grade</Box>
                          <Box component="p" sx={{ fontSize: '1.875rem', fontWeight: 700 }}>{academicPerformance.grade}</Box>
                        </Box>
                      </Box>
                      <Button
                        variant="outline"
                        sx={{ width: '100%' }}
                        onClick={() => navigate(`/parent/child-grades?child=${effectiveChildId}`)}
                      >
                        View Detailed Grades <ArrowForwardIcon sx={{ ml: 1, height: 16, width: 16 }} />
                      </Button>
                    </Box>
                  ) : (
                    <Box sx={{ textAlign: 'center', py: 4, color: 'text.secondary' }}>
                      <DescriptionIcon sx={{ height: 48, width: 48, mx: 'auto', mb: 2, opacity: 0.5 }} />
                      <p>Grades for this term are not yet available</p>
                      <Box component="p" sx={{ fontSize: '0.875rem', mt: 1 }}>Results will be published when ready. You'll receive a notification.</Box>
                    </Box>
                  )}
                </CardContent>
              </Card>

              {/* Attendance Summary */}
              <Card>
                <CardHeader>
                  <CardTitle>Attendance Summary</CardTitle>
                  <CardDescription>This term attendance overview</CardDescription>
                </CardHeader>
                <CardContent>
                  <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                    <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 2 }}>
                      <Box className="bg-success/10" sx={{ textAlign: 'center', p: 2, borderRadius: '8px' }}>
                        <Box component="p" sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'success.main' }}>{attendanceSummary?.present || 0}</Box>
                        <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary', mt: 0.5 }}>Present</Box>
                      </Box>
                      <Box className="bg-destructive/10" sx={{ textAlign: 'center', p: 2, borderRadius: '8px' }}>
                        <Box component="p" sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'error.main' }}>{attendanceSummary?.absent || 0}</Box>
                        <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary', mt: 0.5 }}>Absent</Box>
                      </Box>
                      <Box className="bg-warning/10" sx={{ textAlign: 'center', p: 2, borderRadius: '8px' }}>
                        <Box component="p" sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'warning.main' }}>{attendanceSummary?.late || 0}</Box>
                        <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary', mt: 0.5 }}>Late</Box>
                      </Box>
                    </Box>
                    <Box sx={{ textAlign: 'center' }}>
                      <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>Attendance Rate</Box>
                      <Box component="p" sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{attendanceSummary?.rate || 0}%</Box>
                    </Box>
                    <Button
                      variant="outline"
                      sx={{ width: '100%' }}
                      onClick={() => navigate(`/parent/child-attendance?child=${effectiveChildId}`)}
                    >
                      View Full Attendance History <ArrowForwardIcon sx={{ ml: 1, height: 16, width: 16 }} />
                    </Button>
                  </Box>
                </CardContent>
              </Card>

              {/* Recent Communications & Upcoming Events */}
              <Box sx={{ gridTemplateColumns: { md: 'repeat(2, 1fr)' } ,  display: 'grid', gap: 2 }}>
                <Card>
                  <CardHeader>
                    <CardTitle>Recent Communications</CardTitle>
                  </CardHeader>
                  <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                    {recentCommunications && recentCommunications.length > 0 ? (
                      recentCommunications.slice(0, 5).map((comm: { id: string; subject?: string;[key: string]: unknown }) => (
                        <Box key={comm.id} sx={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', fontSize: '0.875rem', p: 1, border: 1, borderColor: 'divider', borderRadius: 1 }}>
                          <Box sx={{ flex: 1 }}>
                            <Box component="p" sx={{ fontWeight: 500 }}>{comm.subject || "No subject"}</Box>
                            <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
                              From: {comm.profiles?.full_name || "School"} • {format(new Date(comm.created_at), "MMM d")}
                            </Box>
                          </Box>
                          <Badge variant={comm.status === "read" ? "secondary" : "default"} sx={{ ml: 1 }}>
                            {comm.status}
                          </Badge>
                        </Box>
                      ))
                    ) : (
                      <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>No recent communications</Box>
                    )}
                    <Button variant="ghost" size="sm" sx={{ width: '100%', mt: 1 }} onClick={() => navigate("/parent/messages")}>
                      View All Messages <ArrowForwardIcon sx={{ ml: 1, height: 16, width: 16 }} />
                    </Button>
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader>
                    <CardTitle>Upcoming Events</CardTitle>
                  </CardHeader>
                  <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                    {upcomingEvents && upcomingEvents.length > 0 ? (
                      upcomingEvents.slice(0, 3).map((event: { id: string; title?: string;[key: string]: unknown }) => (
                        <Box key={event.id} sx={{ fontSize: '0.875rem', p: 1, border: 1, borderColor: 'divider', borderRadius: 1 }}>
                          <Box component="p" sx={{ fontWeight: 500 }}>{event.title}</Box>
                          <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
                            {format(new Date(event.start_date), "MMM d, yyyy")}
                            {event.event_type && ` • ${event.event_type}`}
                          </Box>
                        </Box>
                      ))
                    ) : (
                      <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>No upcoming events</Box>
                    )}
                    <Button variant="ghost" size="sm" sx={{ width: '100%', mt: 1 }} onClick={() => navigate("/calendar")}>
                      View Calendar <ArrowForwardIcon sx={{ ml: 1, height: 16, width: 16 }} />
                    </Button>
                  </CardContent>
                </Card>
              </Box>
            </>
          )}
        </>
      )}
    </Box>
  );
}
