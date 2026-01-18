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
    <div className="container mx-auto p-6 space-y-6">
      {/* Header */}
      <div className="flex justify-between items-start">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Dean Dashboard</h1>
          <p className="text-muted-foreground">
            Faculty of Science & Technology overview
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline">
            <BarChartIcon className="mr-2 h-4 w-4" />
            Faculty Reports
          </Button>
          <Button>
            <AddIcon className="mr-2 h-4 w-4" />
            Add Department
          </Button>
        </div>
      </div>

      {/* Stats Grid */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-5">
        {statCards.map((stat) => (
          <Card key={stat.label}>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">{stat.label}</CardTitle>
              <stat.icon className={`h-4 w-4 ${stat.color}`} />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">
                {isLoading ? "..." : stat.value.toLocaleString()}
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Main Content */}
      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList>
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="departments">Departments</TabsTrigger>
          <TabsTrigger value="courses">Courses</TabsTrigger>
          <TabsTrigger value="approvals">Approvals</TabsTrigger>
        </TabsList>

        <TabsContent value="overview" className="space-y-4">
          <div className="grid gap-4 md:grid-cols-2">
            {/* Departments */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <MenuBookIcon className="h-5 w-5" />
                  Departments
                </CardTitle>
                <CardDescription>Academic departments in your faculty</CardDescription>
              </CardHeader>
              <CardContent>
                {departments && departments.length > 0 ? (
                  <div className="space-y-3">
                    {departments.map((dept) => (
                      <div
                        key={dept.id}
                        className="flex items-center justify-between p-3 border rounded-lg hover:bg-muted/50 cursor-pointer"
                      >
                        <div className="flex items-center gap-3">
                          <Avatar className="h-10 w-10">
                            <AvatarFallback>{dept.code.slice(0, 2)}</AvatarFallback>
                          </Avatar>
                          <div>
                            <p className="font-medium">{dept.name}</p>
                            <p className="text-sm text-muted-foreground">{dept.code}</p>
                          </div>
                        </div>
                        <Badge variant="outline">View</Badge>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="text-center py-8 text-muted-foreground">
                    <MenuBookIcon className="h-12 w-12 mx-auto mb-2 opacity-50" />
                    <p>No departments configured</p>
                    <Button variant="link">Add Department</Button>
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Pending Approvals */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <AccessTimeIcon className="h-5 w-5" />
                  Pending Approvals
                </CardTitle>
                <CardDescription>Items requiring your attention</CardDescription>
              </CardHeader>
              <CardContent>
                {pendingApprovals && pendingApprovals.length > 0 ? (
                  <div className="space-y-3">
                    {/* Approval items would be rendered here */}
                  </div>
                ) : (
                  <div className="text-center py-8 text-muted-foreground">
                    <CheckCircleIcon className="h-12 w-12 mx-auto mb-2 opacity-50 text-green-500" />
                    <p>All caught up!</p>
                    <p className="text-sm">No pending approvals</p>
                  </div>
                )}
              </CardContent>
            </Card>
          </div>

          {/* Course Sections */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <SchoolIcon className="h-5 w-5" />
                Current Semester Courses
              </CardTitle>
              <CardDescription>Active course sections and enrollment status</CardDescription>
            </CardHeader>
            <CardContent>
              {courseSections && courseSections.length > 0 ? (
                <div className="overflow-x-auto">
                  <table className="w-full">
                    <thead>
                      <tr className="border-b">
                        <th className="text-left py-2 px-4">Course</th>
                        <th className="text-left py-2 px-4">Section</th>
                        <th className="text-left py-2 px-4">Enrollment</th>
                        <th className="text-left py-2 px-4">Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {courseSections.map((section: CourseSection) => (
                        <tr key={section.id} className="border-b hover:bg-muted/50">
                          <td className="py-2 px-4">
                            <p className="font-medium">{section.university_courses?.name || "N/A"}</p>
                            <p className="text-sm text-muted-foreground">{section.university_courses?.code}</p>
                          </td>
                          <td className="py-2 px-4">{section.section_number}</td>
                          <td className="py-2 px-4">
                            {section.current_enrollment}/{section.max_enrollment}
                          </td>
                          <td className="py-2 px-4">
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
                </div>
              ) : (
                <div className="text-center py-8 text-muted-foreground">
                  <SchoolIcon className="h-12 w-12 mx-auto mb-2 opacity-50" />
                  <p>No course sections for current semester</p>
                </div>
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
              {/* <p className="text-muted-foreground">Approval workflow coming soon...</p> */}
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
