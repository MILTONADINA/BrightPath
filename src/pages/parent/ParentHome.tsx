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
import { supabase } from "@/integrations/supabase/client";
import { useChildrenForParent } from "@/hooks/useStudents";
import { useUnreadMessages } from "@/hooks/useCommunication";
import { useStudentAcademicPerformance } from "@/hooks/useGrades";
import { useStudentUpcomingEvents } from "@/hooks/useCalendarEvents";
import { useStudentFeeSummaryDashboard } from "@/hooks/useStudents";
import { useStudentAttendanceStats } from "@/hooks/useAttendanceStats";
import { formatCurrency } from "@/lib/utils";
import { format } from "date-fns";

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
      if (!profile?.school_id) return null;
      const { data } = await supabase
        .from("terms")
        .select("id, name")
        .eq("tenant_id", profile.tenant_id)
        .eq("is_current", true)
        .maybeSingle();
      return data;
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
    <div className="space-y-6">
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
        <div className="flex items-center justify-center py-12">
          <LoadingSpinner />
        </div>
      )}

      {!children || children.length === 0 ? (
        !childrenLoading && (
          <Card>
            <CardContent className="py-12 text-center">
              <PersonIcon className="h-12 w-12 mx-auto mb-4 opacity-50" />
              <p className="text-muted-foreground mb-4">
                No children linked to your account
              </p>
              <p className="text-sm text-muted-foreground">
                Please contact the school to link your child's account to your parent profile.
              </p>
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
                  <TabsList className="grid w-full" style={{ gridTemplateColumns: `repeat(${children.length}, 1fr)` }}>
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
                  <div className="flex items-center justify-between">
                    <div>
                      <CardTitle>{selectedChild.name}</CardTitle>
                      <CardDescription>
                        {selectedChild.class} • Admission: {selectedChild.admissionNumber}
                      </CardDescription>
                    </div>
                    <Badge variant="outline">{academicPerformance?.termName || "Current Term"}</Badge>
                  </div>
                </CardHeader>
              </Card>

              {/* Key Metrics */}
              <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
                <Card className="cursor-pointer hover:bg-accent/50 transition-colors" onClick={() => navigate("/parent/child-fees")}>
                  <CardHeader className="flex flex-row items-center justify-between pb-2">
                    <CardTitle className="text-sm font-medium text-muted-foreground">Fee Summary</CardTitle>
                    <AttachMoneyIcon className={`h-5 w-5 ${feeSummary && feeSummary.balance > 0 ? "text-destructive" : "text-success"}`} />
                  </CardHeader>
                  <CardContent>
                    <div className="text-2xl font-bold">
                      {formatCurrency(feeSummary?.balance || 0)}
                    </div>
                    <p className="text-xs text-muted-foreground mt-1">
                      {feeSummary && feeSummary.balance === 0 ? "Fully paid" : "Outstanding balance"}
                    </p>
                  </CardContent>
                </Card>

                <Card className="cursor-pointer hover:bg-accent/50 transition-colors" onClick={() => navigate("/parent/child-grades")}>
                  <CardHeader className="flex flex-row items-center justify-between pb-2">
                    <CardTitle className="text-sm font-medium text-muted-foreground">Academic Performance</CardTitle>
                    <TrendingUpIcon className="h-5 w-5 text-primary" />
                  </CardHeader>
                  <CardContent>
                    {academicPerformance ? (
                      <>
                        <div className="text-2xl font-bold">
                          {academicPerformance.average}%
                        </div>
                        <p className="text-xs text-muted-foreground mt-1">
                          Grade: {academicPerformance.grade}
                        </p>
                      </>
                    ) : (
                      <>
                        <div className="text-2xl font-bold">N/A</div>
                        <p className="text-xs text-muted-foreground mt-1">No grades available yet</p>
                      </>
                    )}
                  </CardContent>
                </Card>

                <Card className="cursor-pointer hover:bg-accent/50 transition-colors" onClick={() => navigate("/parent/child-attendance")}>
                  <CardHeader className="flex flex-row items-center justify-between pb-2">
                    <CardTitle className="text-sm font-medium text-muted-foreground">Attendance</CardTitle>
                    <AssignmentTurnedInIcon className="h-5 w-5 text-success" />
                  </CardHeader>
                  <CardContent>
                    <div className="text-2xl font-bold">{attendanceSummary?.rate || 0}%</div>
                    <p className="text-xs text-muted-foreground mt-1">
                      Present: {attendanceSummary?.present || 0} | Absent: {attendanceSummary?.absent || 0}
                    </p>
                  </CardContent>
                </Card>

                <Card className="cursor-pointer hover:bg-accent/50 transition-colors" onClick={() => navigate("/parent/messages")}>
                  <CardHeader className="flex flex-row items-center justify-between pb-2">
                    <CardTitle className="text-sm font-medium text-muted-foreground">Unread Messages</CardTitle>
                    <ChatIcon className="h-5 w-5 text-accent" />
                  </CardHeader>
                  <CardContent>
                    <div className="text-2xl font-bold">
                      {recentCommunications?.filter((c: { status?: string }) => c.status !== "read").length || 0}
                    </div>
                    <p className="text-xs text-muted-foreground mt-1">Recent communications</p>
                  </CardContent>
                </Card>
              </div>

              {/* Fee Summary Detail */}
              <Card>
                <CardHeader>
                  <div className="flex items-center justify-between">
                    <div>
                      <CardTitle>Fee Summary</CardTitle>
                      <CardDescription>Current term fees and payment status</CardDescription>
                    </div>
                    {feeSummary && feeSummary.balance > 0 && (
                      <Button onClick={() => navigate(`/parent/child-fees?child=${effectiveChildId}`)}>
                        Pay Now
                      </Button>
                    )}
                  </div>
                </CardHeader>
                <CardContent>
                  <div className="space-y-4">
                    <div className="flex items-center justify-between">
                      <span className="text-sm text-muted-foreground">Total Fees</span>
                      <span className="font-medium">{formatCurrency(feeSummary?.totalOwed || 0)}</span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-sm text-muted-foreground">Paid</span>
                      <span className="font-medium text-success">{formatCurrency(feeSummary?.totalPaid || 0)}</span>
                    </div>
                    <div className="flex items-center justify-between pt-2 border-t">
                      <span className="font-medium">Balance Due</span>
                      <span className={`font-bold text-lg ${feeSummary && feeSummary.balance > 0 ? "text-destructive" : "text-success"}`}>
                        {formatCurrency(feeSummary?.balance || 0)}
                      </span>
                    </div>
                    {feeSummary && feeSummary.invoices.length > 0 && (
                      <Button
                        variant="outline"
                        className="w-full mt-4"
                        onClick={() => navigate(`/parent/child-fees?child=${effectiveChildId}`)}
                      >
                        View All Invoices <ArrowForwardIcon className="ml-2 h-4 w-4" />
                      </Button>
                    )}
                  </div>
                </CardContent>
              </Card>

              {/* Academic Performance */}
              <Card>
                <CardHeader>
                  <div className="flex items-center justify-between">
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
                        <DownloadIcon className="h-4 w-4 mr-2" />
                        Download Report Card
                      </Button>
                    )}
                  </div>
                </CardHeader>
                <CardContent>
                  {academicPerformance ? (
                    <div className="space-y-4">
                      <div className="flex items-center justify-between p-4 bg-muted rounded-lg">
                        <div>
                          <p className="text-sm text-muted-foreground">Term Average</p>
                          <p className="text-3xl font-bold">{academicPerformance.average}%</p>
                        </div>
                        <div className="text-right">
                          <p className="text-sm text-muted-foreground">Grade</p>
                          <p className="text-3xl font-bold">{academicPerformance.grade}</p>
                        </div>
                      </div>
                      <Button
                        variant="outline"
                        className="w-full"
                        onClick={() => navigate(`/parent/child-grades?child=${effectiveChildId}`)}
                      >
                        View Detailed Grades <ArrowForwardIcon className="ml-2 h-4 w-4" />
                      </Button>
                    </div>
                  ) : (
                    <div className="text-center py-8 text-muted-foreground">
                      <DescriptionIcon className="h-12 w-12 mx-auto mb-4 opacity-50" />
                      <p>Grades for this term are not yet available</p>
                      <p className="text-sm mt-2">Results will be published when ready. You'll receive a notification.</p>
                    </div>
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
                  <div className="space-y-4">
                    <div className="grid grid-cols-3 gap-4">
                      <div className="text-center p-4 bg-success/10 rounded-lg">
                        <p className="text-2xl font-bold text-success">{attendanceSummary?.present || 0}</p>
                        <p className="text-xs text-muted-foreground mt-1">Present</p>
                      </div>
                      <div className="text-center p-4 bg-destructive/10 rounded-lg">
                        <p className="text-2xl font-bold text-destructive">{attendanceSummary?.absent || 0}</p>
                        <p className="text-xs text-muted-foreground mt-1">Absent</p>
                      </div>
                      <div className="text-center p-4 bg-warning/10 rounded-lg">
                        <p className="text-2xl font-bold text-warning">{attendanceSummary?.late || 0}</p>
                        <p className="text-xs text-muted-foreground mt-1">Late</p>
                      </div>
                    </div>
                    <div className="text-center">
                      <p className="text-sm text-muted-foreground">Attendance Rate</p>
                      <p className="text-2xl font-bold">{attendanceSummary?.rate || 0}%</p>
                    </div>
                    <Button
                      variant="outline"
                      className="w-full"
                      onClick={() => navigate(`/parent/child-attendance?child=${effectiveChildId}`)}
                    >
                      View Full Attendance History <ArrowForwardIcon className="ml-2 h-4 w-4" />
                    </Button>
                  </div>
                </CardContent>
              </Card>

              {/* Recent Communications & Upcoming Events */}
              <div className="grid gap-4 md:grid-cols-2">
                <Card>
                  <CardHeader>
                    <CardTitle>Recent Communications</CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-2">
                    {recentCommunications && recentCommunications.length > 0 ? (
                      recentCommunications.slice(0, 5).map((comm: { id: string; subject?: string;[key: string]: unknown }) => (
                        <div key={comm.id} className="flex items-start justify-between text-sm p-2 border rounded">
                          <div className="flex-1">
                            <p className="font-medium">{comm.subject || "No subject"}</p>
                            <p className="text-xs text-muted-foreground">
                              From: {comm.profiles?.full_name || "School"} • {format(new Date(comm.created_at), "MMM d")}
                            </p>
                          </div>
                          <Badge variant={comm.status === "read" ? "secondary" : "default"} className="ml-2">
                            {comm.status}
                          </Badge>
                        </div>
                      ))
                    ) : (
                      <p className="text-sm text-muted-foreground">No recent communications</p>
                    )}
                    <Button variant="ghost" size="sm" className="w-full mt-2" onClick={() => navigate("/parent/messages")}>
                      View All Messages <ArrowForwardIcon className="ml-2 h-4 w-4" />
                    </Button>
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader>
                    <CardTitle>Upcoming Events</CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-2">
                    {upcomingEvents && upcomingEvents.length > 0 ? (
                      upcomingEvents.slice(0, 3).map((event: { id: string; title?: string;[key: string]: unknown }) => (
                        <div key={event.id} className="text-sm p-2 border rounded">
                          <p className="font-medium">{event.title}</p>
                          <p className="text-xs text-muted-foreground">
                            {format(new Date(event.start_date), "MMM d, yyyy")}
                            {event.event_type && ` • ${event.event_type}`}
                          </p>
                        </div>
                      ))
                    ) : (
                      <p className="text-sm text-muted-foreground">No upcoming events</p>
                    )}
                    <Button variant="ghost" size="sm" className="w-full mt-2" onClick={() => navigate("/calendar")}>
                      View Calendar <ArrowForwardIcon className="ml-2 h-4 w-4" />
                    </Button>
                  </CardContent>
                </Card>
              </div>
            </>
          )}
        </>
      )}
    </div>
  );
}
