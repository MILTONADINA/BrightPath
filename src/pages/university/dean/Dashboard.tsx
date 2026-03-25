import { useState } from "react";
import AccessTimeIcon from "@mui/icons-material/AccessTime";
import AddIcon from "@mui/icons-material/Add";
import BarChartIcon from "@mui/icons-material/BarChart";
import CalendarTodayIcon from "@mui/icons-material/CalendarToday";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import DescriptionIcon from "@mui/icons-material/Description";
import MenuBookIcon from "@mui/icons-material/MenuBook";
import PeopleIcon from "@mui/icons-material/People";
import SchoolIcon from "@mui/icons-material/School";
import { ErrorState } from "@/components/shared/ErrorState";
import { useAuth } from "@/contexts/AuthContext";
import { useDeanStats, useDeanDepartments, useDeanCourseSections, type CourseSection } from "@/hooks/useUniversity";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { CoursesTable } from "@/components/courses/CoursesTable";
import { DepartmentList } from "@/components/university/DepartmentList";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { format } from "date-fns";
import { useTranslation } from "react-i18next";
import Box from "@mui/material/Box";

export default function DeanDashboard() {
  const { t } = useTranslation('pages');
  const { user, profile, error: authError } = useAuth();
  const tenantId = profile?.tenant_id || "";
  const [activeTab, setActiveTab] = useState("overview");
  const [courseSearch, setCourseSearch] = useState("");

  // Use hooks instead of inline queries
  const { data: facultyStats, isLoading, error: facultyStatsError } = useDeanStats(tenantId);
  const { data: departments, error: departmentsError } = useDeanDepartments(tenantId);
  const { data: courseSections, error: courseSectionsError } = useDeanCourseSections(tenantId);
  
  // Placeholder for pending approvals (would be a separate hook in full implementation)
  const pendingApprovals: unknown[] = [];

  const statCards = [
    { label: "Departments", value: facultyStats?.departments || 0, icon: MenuBookIcon, color: "text-blue-600" },
    { label: "Programs", value: 0, icon: DescriptionIcon, color: "text-green-600" },
    { label: "Active Courses", value: facultyStats?.courses || 0, icon: SchoolIcon, color: "text-purple-600" },
    { label: "Students", value: facultyStats?.students || 0, icon: PeopleIcon, color: "text-orange-600" },
    { label: "Academic Staff", value: facultyStats?.lecturers || 0, icon: PeopleIcon, color: "text-cyan-600" },
  ];

  return (
    <Box sx={{ maxWidth: 'lg', mx: 'auto', px: 2, p: 3, display: 'flex', flexDirection: 'column', gap: 3 }}>
      {/* Header */}
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
        <div>
          <Box component="h1" className="tracking-tight" sx={{ fontSize: '1.875rem', fontWeight: 700 }}>Dean Dashboard</Box>
          <Box component="p" sx={{ color: 'text.secondary' }}>
            Faculty of Science & Technology overview
          </Box>
        </div>
        <Box sx={{ display: 'flex', gap: 1 }}>
          <Button variant="outline">
            <BarChartIcon sx={{ mr: 1, height: 16, width: 16 }} />
            Faculty Reports
          </Button>
          <Button>
            <AddIcon sx={{ mr: 1, height: 16, width: 16 }} />
            Add Department
          </Button>
        </Box>
      </Box>

      {/* Stats Grid */}
      <Box sx={{ gridTemplateColumns: { lg: 'repeat(5, 1fr)' } ,  display: 'grid', gap: 2 }}>
        {statCards.map((stat) => (
          <Card key={stat.label}>
            <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
              <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>{stat.label}</CardTitle>
              <stat.icon className={`h-4 w-4 ${stat.color}`} />
            </CardHeader>
            <CardContent>
              <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>
                {isLoading ? "..." : stat.value.toLocaleString()}
              </Box>
            </CardContent>
          </Card>
        ))}
      </Box>

      {/* Main Content */}
      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList>
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="departments">Departments</TabsTrigger>
          <TabsTrigger value="courses">Courses</TabsTrigger>
          <TabsTrigger value="approvals">Approvals</TabsTrigger>
        </TabsList>

        <TabsContent value="overview" sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <Box sx={{ gridTemplateColumns: { md: 'repeat(2, 1fr)' } ,  display: 'grid', gap: 2 }}>
            {/* Departments */}
            <Card>
              <CardHeader>
                <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                  <MenuBookIcon sx={{ height: 20, width: 20 }} />
                  Departments
                </CardTitle>
                <CardDescription>Academic departments in your faculty</CardDescription>
              </CardHeader>
              <CardContent>
                {departments && departments.length > 0 ? (
                  <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
                    {departments.map((dept) => (
                      <Box
                        key={dept.id} className="hover:bg-muted/50" sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', p: 1.5, border: 1, borderColor: 'divider', borderRadius: '8px', cursor: 'pointer' }}>
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
                          <Avatar sx={{ height: 40, width: 40 }}>
                            <AvatarFallback>{dept.code.slice(0, 2)}</AvatarFallback>
                          </Avatar>
                          <div>
                            <Box component="p" sx={{ fontWeight: 500 }}>{dept.name}</Box>
                            <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>{dept.code}</Box>
                          </div>
                        </Box>
                        <Badge variant="outline">View</Badge>
                      </Box>
                    ))}
                  </Box>
                ) : (
                  <Box sx={{ textAlign: 'center', py: 4, color: 'text.secondary' }}>
                    <MenuBookIcon sx={{ height: 48, width: 48, mx: 'auto', mb: 1, opacity: 0.5 }} />
                    <p>No departments configured</p>
                    <Button variant="link">Add Department</Button>
                  </Box>
                )}
              </CardContent>
            </Card>

            {/* Pending Approvals */}
            <Card>
              <CardHeader>
                <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                  <AccessTimeIcon sx={{ height: 20, width: 20 }} />
                  Pending Approvals
                </CardTitle>
                <CardDescription>Items requiring your attention</CardDescription>
              </CardHeader>
              <CardContent>
                {pendingApprovals && pendingApprovals.length > 0 ? (
                  <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
                    {/* Approval items would be rendered here */}
                  </Box>
                ) : (
                  <Box sx={{ textAlign: 'center', py: 4, color: 'text.secondary' }}>
                    <CheckCircleIcon sx={{ height: 48, width: 48, mx: 'auto', mb: 1, opacity: 0.5, color: 'success.main' }} />
                    <p>All caught up!</p>
                    <Box component="p" sx={{ fontSize: '0.875rem' }}>No pending approvals</Box>
                  </Box>
                )}
              </CardContent>
            </Card>
          </Box>

          {/* Course Sections */}
          <Card>
            <CardHeader>
              <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                <SchoolIcon sx={{ height: 20, width: 20 }} />
                Current Semester Courses
              </CardTitle>
              <CardDescription>Active course sections and enrollment status</CardDescription>
            </CardHeader>
            <CardContent>
              {courseSections && courseSections.length > 0 ? (
                <Box sx={{ overflowX: 'auto' }}>
                  <table sx={{ width: '100%' }}>
                    <thead>
                      <tr sx={{ borderBottom: 1, borderColor: 'divider' }}>
                        <th sx={{ textAlign: 'left', py: 1, px: 2 }}>Course</th>
                        <th sx={{ textAlign: 'left', py: 1, px: 2 }}>Section</th>
                        <th sx={{ textAlign: 'left', py: 1, px: 2 }}>Enrollment</th>
                        <th sx={{ textAlign: 'left', py: 1, px: 2 }}>Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {courseSections.map((section: CourseSection) => (
                        <tr key={section.id} className="hover:bg-muted/50" sx={{ borderBottom: 1, borderColor: 'divider' }}>
                          <td sx={{ py: 1, px: 2 }}>
                            <Box component="p" sx={{ fontWeight: 500 }}>{section.university_courses?.name || "N/A"}</Box>
                            <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>{section.university_courses?.code}</Box>
                          </td>
                          <td sx={{ py: 1, px: 2 }}>{section.section_number}</td>
                          <td sx={{ py: 1, px: 2 }}>
                            {section.current_enrollment}/{section.max_enrollment}
                          </td>
                          <td sx={{ py: 1, px: 2 }}>
                            <Badge
                              variant={
                                section.status === "open"
                                  ? "default"
                                  : section.status === "closed"
                                  ? "secondary"
                                  : "destructive"
                              }
                            >
                              {section.status}
                            </Badge>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </Box>
              ) : (
                <Box sx={{ textAlign: 'center', py: 4, color: 'text.secondary' }}>
                  <SchoolIcon sx={{ height: 48, width: 48, mx: 'auto', mb: 1, opacity: 0.5 }} />
                  <p>No course sections for current semester</p>
                </Box>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="departments">
          <Card>
            <CardHeader>
              <CardTitle>Department Management</CardTitle>
              <CardDescription>Manage departments and their chairs</CardDescription>
            </CardHeader>
            <CardContent>
              <DepartmentList />
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="courses">
          <Card>
            <CardHeader>
              <CardTitle>Course Management</CardTitle>
              <CardDescription>Manage courses and offerings</CardDescription>
            </CardHeader>
            <CardContent>
              <CoursesTable searchQuery={courseSearch} />
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="approvals">
          <Card>
            <CardHeader>
              <CardTitle>Approval Queue</CardTitle>
              <CardDescription>Grade approvals and other pending items</CardDescription>
            </CardHeader>
              {/* <Box component="p" sx={{ color: 'text.secondary' }}>Approval workflow coming soon...</Box> */}
          </Card>
        </TabsContent>
      </Tabs>
    </Box>
  );
}
