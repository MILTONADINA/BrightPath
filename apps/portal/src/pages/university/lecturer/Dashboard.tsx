import { useState } from "react";

import AssignmentTurnedInIcon from "@mui/icons-material/AssignmentTurnedIn";
import CalendarTodayIcon from "@mui/icons-material/CalendarToday";
import DescriptionIcon from "@mui/icons-material/Description";
import EditIcon from "@mui/icons-material/Edit";
import MenuBookIcon from "@mui/icons-material/MenuBook";
import PeopleIcon from "@mui/icons-material/People";

import UploadIcon from "@mui/icons-material/Upload";
import VisibilityIcon from "@mui/icons-material/Visibility";

import { useAuth } from "@/contexts/AuthContext";
import { useLecturerCourses, useLecturerStats, type CourseSection } from "@/hooks/useUniversity";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";

import Box from "@mui/material/Box";
import CircularProgress from "@mui/material/CircularProgress";
import { ErrorState } from "@/components/shared/ErrorState";

export default function LecturerDashboard() {
  // `tenantId` is not a member of AuthContext — the destructure yielded
  // `undefined`, every `enabled: !!tenantId` query stayed disabled, and the
  // tiles rendered 0 with no spinner and no error. The context exposes
  // getCurrentTenantId().
  const { user, getCurrentTenantId } = useAuth();
  const tenantId = getCurrentTenantId() ?? undefined;
  const [activeTab, setActiveTab] = useState("courses");

  // Use hooks instead of inline queries
  const { data: myCourses, isLoading: coursesLoading, error: coursesError, refetch } = useLecturerCourses(tenantId, user?.id);
  const { data: lecturerStats, isLoading: statsLoading, error: statsError, refetch: refetchStats } =
    useLecturerStats(tenantId, user?.id);

  // INV-TRUTH-002 / INV-TRUTH-004: only aggregates whose backend query is
  // lecturer-scoped are displayed. `upcomingClasses` traverses the K-12 class-
  // teacher relation with no date predicate, so it cannot measure this viewer.
  const statCards = [
    { label: "My Courses", value: lecturerStats?.myCourses ?? "—", icon: MenuBookIcon, color: "#2563eb" },
    { label: "Total Students", value: lecturerStats?.totalStudents ?? "—", icon: PeopleIcon, color: "#16a34a" },
    { label: "Pending Grades", value: lecturerStats?.pendingGrades ?? "—", icon: AssignmentTurnedInIcon, color: "#ea580c" },
  ];

  if (coursesLoading || statsLoading) {
    return <Box sx={{ display: "flex", justifyContent: "center", py: 10 }}><CircularProgress /></Box>;
  }
  if (coursesError || statsError) {
    return <ErrorState error={coursesError ?? statsError} title="Failed to load lecturer dashboard" retry={() => { void refetch(); void refetchStats(); }} />;
  }

  return (
    <Box sx={{ maxWidth: 'lg', mx: 'auto', px: 2, p: 3, display: 'flex', flexDirection: 'column', gap: 3 }}>
      {/* Header */}
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
        <div>
          <Box component="h1" sx={{ fontSize: '1.875rem', fontWeight: 700 }}>Lecturer Dashboard</Box>
          <Box component="p" sx={{ color: 'text.secondary' }}>
            Welcome, {user?.email?.split("@")[0]}. Manage your courses and students.
          </Box>
        </div>
        {/* Backing flows (materials upload, grade-entry screens, /university/sections/*)
            are not built yet; disable so the dashboard never presents an
            actionable-looking control that silently no-ops. */}
        <Box sx={{ display: 'flex', gap: 1 }}>
          <Button variant="outline" disabled title="Coming soon">
            <UploadIcon sx={{ mr: 1, height: 16, width: 16 }} />
            Upload Materials
          </Button>
          <Button disabled title="Coming soon">
            <AssignmentTurnedInIcon sx={{ mr: 1, height: 16, width: 16 }} />
            Enter Grades
          </Button>
        </Box>
      </Box>

      {/* Stats Grid */}
      <Box sx={{ gridTemplateColumns: { lg: 'repeat(3, 1fr)' } ,  display: 'grid', gap: 2 }}>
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
          <TabsTrigger value="courses">My Courses</TabsTrigger>
          <TabsTrigger value="schedule">Schedule</TabsTrigger>
          <TabsTrigger value="grades">Grades</TabsTrigger>
          <TabsTrigger value="materials">Course Materials</TabsTrigger>
        </TabsList>

        <TabsContent value="courses" sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          {coursesLoading ? (
            <Card>
              <CardContent sx={{ py: 4, textAlign: 'center' }}>Loading courses...</CardContent>
            </Card>
          ) : myCourses && myCourses.length > 0 ? (
            <Box sx={{ gridTemplateColumns: { lg: 'repeat(3, 1fr)' } ,  display: 'grid', gap: 2 }}>
              {myCourses.map((section: CourseSection) => (
                <Card key={section.id} sx={{ transition: 'box-shadow .2s', '&:hover': { boxShadow: 3 } }}>
                  <CardHeader>
                    <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                      <div>
                        <CardTitle sx={{ fontSize: '1.125rem' }}>
                          {section.university_courses?.name || "Course"}
                        </CardTitle>
                        <CardDescription>
                          {section.university_courses?.code} - Section {section.section_number}
                        </CardDescription>
                      </div>
                      {/* INV-TRUTH-002: missing credits are unknown, not a plausible three-credit course. */}
                      <Badge>{section.university_courses?.credits ?? "—"} CR</Badge>
                    </Box>
                  </CardHeader>
                  <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                    {/* Enrollment Progress */}
                    <div>
                      <Box sx={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.875rem', mb: 0.5 }}>
                        <span>Enrollment</span>
                        <span>
                          {section.current_enrollment}/{section.max_enrollment}
                        </span>
                      </Box>
                      <Progress
                        value={section.max_enrollment ? ((section.current_enrollment ?? 0) / section.max_enrollment) * 100 : 0}
                        sx={{ height: 8 }}
                      />
                    </div>

                    {/* Quick Actions */}
                    <Box sx={{ display: 'flex', gap: 1 }}>
                      <Button variant="outline" size="sm" disabled title="Coming soon" sx={{ flex: 1 }}>
                        <VisibilityIcon sx={{ height: 16, width: 16, mr: 0.5 }} />
                        View
                      </Button>
                      <Button variant="outline" size="sm" disabled title="Coming soon" sx={{ flex: 1 }}>
                        <PeopleIcon sx={{ height: 16, width: 16, mr: 0.5 }} />
                        Roster
                      </Button>
                      <Button variant="outline" size="sm" disabled title="Coming soon" sx={{ flex: 1 }}>
                        <EditIcon sx={{ height: 16, width: 16, mr: 0.5 }} />
                        Grades
                      </Button>
                    </Box>
                  </CardContent>
                </Card>
              ))}
            </Box>
          ) : (
            <Card>
              <CardContent sx={{ py: 6, textAlign: 'center' }}>
                <MenuBookIcon sx={{ height: 64, width: 64, mx: 'auto', mb: 2, opacity: 0.5 }} />
                <Box component="h3" sx={{ fontSize: '1.125rem', fontWeight: 500, mb: 1 }}>No Courses Assigned</Box>
                <Box component="p" sx={{ color: 'text.secondary' }}>
                  You don't have any courses assigned for this semester.
                </Box>
              </CardContent>
            </Card>
          )}
        </TabsContent>

        <TabsContent value="schedule">
          <Card>
            <CardHeader>
              <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                <CalendarTodayIcon sx={{ height: 20, width: 20 }} />
                Weekly Schedule
              </CardTitle>
              <CardDescription>Your teaching schedule for this week</CardDescription>
            </CardHeader>
            <CardContent>
              <Box sx={{ textAlign: 'center', py: 4, color: 'text.secondary' }}>
                <CalendarTodayIcon sx={{ height: 48, width: 48, mx: 'auto', mb: 1, opacity: 0.5 }} />
                {/* <p>Weekly schedule view coming soon</p> */}
              </Box>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="grades">
          <Card>
            <CardHeader>
              <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                <AssignmentTurnedInIcon sx={{ height: 20, width: 20 }} />
                Grade Entry
              </CardTitle>
              <CardDescription>Enter and manage student grades</CardDescription>
            </CardHeader>
            <CardContent>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                <Box sx={{ display: 'flex', gap: 2 }}>
                  <Button disabled title="Coming soon">
                    <DescriptionIcon sx={{ mr: 1, height: 16, width: 16 }} />
                    CAT Grades
                  </Button>
                  <Button variant="outline" disabled title="Coming soon">
                    <DescriptionIcon sx={{ mr: 1, height: 16, width: 16 }} />
                    Assignment Grades
                  </Button>
                  <Button variant="outline" disabled title="Coming soon">
                    <DescriptionIcon sx={{ mr: 1, height: 16, width: 16 }} />
                    Final Exam Grades
                  </Button>
                </Box>
                <Box component="p" sx={{ color: 'text.secondary' }}>
                  Select a course from "My Courses" tab to enter grades for students.
                </Box>
              </Box>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="materials">
          <Card>
            <CardHeader>
              <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                <UploadIcon sx={{ height: 20, width: 20 }} />
                Course Materials
              </CardTitle>
              <CardDescription>Upload and manage learning materials</CardDescription>
            </CardHeader>
            <CardContent>
              <Box sx={{ textAlign: 'center', py: 4 }}>
                <UploadIcon sx={{ height: 48, width: 48, mx: 'auto', mb: 2, opacity: 0.5 }} />
                <Box component="p" sx={{ color: 'text.secondary', mb: 2 }}>
                  Upload lecture notes, slides, and other materials
                </Box>
                <Button disabled title="Coming soon">
                  <UploadIcon sx={{ mr: 1, height: 16, width: 16 }} />
                  Upload Materials
                </Button>
              </Box>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </Box>
  );
}
