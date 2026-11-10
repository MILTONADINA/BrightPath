import { useState } from "react";
import { useNavigate } from "react-router-dom";
import AccessTimeIcon from "@mui/icons-material/AccessTime";
import AddIcon from "@mui/icons-material/Add";
import BarChartIcon from "@mui/icons-material/BarChart";

import DescriptionIcon from "@mui/icons-material/Description";
import MenuBookIcon from "@mui/icons-material/MenuBook";
import PeopleIcon from "@mui/icons-material/People";
import SchoolIcon from "@mui/icons-material/School";

import { useAuth } from "@/contexts/AuthContext";
import { useDeanStats, useDeanDepartments, useDeanCourseSections, type CourseSection } from "@/hooks/useUniversity";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { CoursesTable } from "@/components/courses/CoursesTable";
import { DepartmentList } from "@/components/university/DepartmentList";
import { ErrorState } from "@/components/shared/ErrorState";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";

import Box from "@mui/material/Box";
import { TableCell } from "@mui/material";

export default function DeanDashboard() {

  const navigate = useNavigate();
  const { profile } = useAuth();
  const tenantId = profile?.tenant_id || "";
  const [activeTab, setActiveTab] = useState("overview");
  const [courseSearch] = useState("");

  // Use hooks instead of inline queries
  const { data: facultyStats, isLoading, error: statsError, refetch: refetchStats } = useDeanStats(tenantId);
  const { data: departments, error: departmentsError, refetch: refetchDepartments } = useDeanDepartments(tenantId);
  const { data: courseSectionPage, error: sectionsError, refetch: refetchSections } = useDeanCourseSections(tenantId);
  const courseSections = courseSectionPage?.items;

  const readError = statsError || departmentsError || sectionsError;
  // INV-TRUTH-001: failed dean reads are not zero faculty KPIs, empty
  // departments, or a genuinely empty current-semester course list.
  if (readError) return <ErrorState error={readError} title="Failed to load dean dashboard"
    retry={() => void Promise.all([refetchStats(), refetchDepartments(), refetchSections()])} />;

  const statCards = [
    { label: "Departments", value: facultyStats?.departments || 0, icon: MenuBookIcon, color: "#2563eb" },
    // Was a literal `0`: the card claimed a measurement no query produced, next to
    // four figures that ARE measured. /university/dean/stats now counts
    // academic_programs under the same resolved leader scope — see deanStats().
    { label: "Programs", value: facultyStats?.programs ?? 0, icon: DescriptionIcon, color: "#16a34a" },
    { label: "Active Courses", value: facultyStats?.courses || 0, icon: SchoolIcon, color: "#9333ea" },
    { label: "Students", value: facultyStats?.students || 0, icon: PeopleIcon, color: "#ea580c" },
    { label: "Academic Staff", value: facultyStats?.lecturers || 0, icon: PeopleIcon, color: "#0891b2" },
  ];

  return (
    <Box sx={{ maxWidth: 'lg', mx: 'auto', px: 2, p: 3, display: 'flex', flexDirection: 'column', gap: 3 }}>
      {/* Header */}
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
        <div>
          <Box component="h1" sx={{ fontSize: '1.875rem', fontWeight: 700 }}>Dean Dashboard</Box>
          <Box component="p" sx={{ color: 'text.secondary' }}>
            {/* Was the hard-coded literal "Faculty of Science & Technology overview".
                The five figures below are scoped to whatever faculty/departments the
                signed-in leader actually owns, so a fixed name mislabelled every dean
                but one — and a mislabelled figure is a wrong figure. `scopeLabel` is
                null only for tenant-wide readers (admin / VC / registrar). */}
            {facultyStats?.scopeLabel
              ? `${facultyStats.scopeLabel} overview`
              : "Institution-wide faculty overview"}
          </Box>
        </div>
        <Box sx={{ display: 'flex', gap: 1 }}>
          <Button variant="outline" onClick={() => { void navigate("/reports"); /* void: router navigation does not reject unhandled */ }}>
            <BarChartIcon sx={{ mr: 1, height: 16, width: 16 }} />
            Faculty Reports
          </Button>
          <Button onClick={() => setActiveTab("departments")}>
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
              <stat.icon sx={{ fontSize: 16, color: stat.color }} />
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
          <TabsTrigger value="approvals" disabled>Approvals unavailable</TabsTrigger>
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
                        key={dept.id} sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', p: 1.5, border: 1, borderColor: 'divider', borderRadius: '8px' }}>
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
                          <Avatar sx={{ height: 40, width: 40 }}>
                            <AvatarFallback>{dept.code.slice(0, 2)}</AvatarFallback>
                          </Avatar>
                          <div>
                            <Box component="p" sx={{ fontWeight: 500 }}>{dept.name}</Box>
                            <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>{dept.code}</Box>
                          </div>
                        </Box>
                        <Button variant="outline" size="sm" onClick={() => setActiveTab("departments")}>View directory</Button>
                      </Box>
                    ))}
                  </Box>
                ) : (
                  <Box sx={{ textAlign: 'center', py: 4, color: 'text.secondary' }}>
                    <MenuBookIcon sx={{ height: 48, width: 48, mx: 'auto', mb: 1, opacity: 0.5 }} />
                    <p>No departments configured</p>
                    <Button variant="link" onClick={() => setActiveTab("departments")}>Add Department</Button>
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
                <Box sx={{ textAlign: 'center', py: 4, color: 'text.secondary' }}>
                  <AccessTimeIcon sx={{ height: 48, width: 48, mx: 'auto', mb: 1, opacity: 0.5 }} />
                  <p>Approval queue unavailable</p>
                  <Box component="p" sx={{ fontSize: '0.875rem' }}>
                    No authoritative dean approval source is connected yet, so this dashboard cannot report whether work is pending.
                  </Box>
                </Box>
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
              <CardDescription>
                {courseSectionPage?.period
                  ? `${courseSectionPage.period.academicYearName} · ${courseSectionPage.period.semesterName} · ${courseSectionPage.total} active section${courseSectionPage.total === 1 ? '' : 's'}`
                  : 'No current academic period is configured'}
              </CardDescription>
            </CardHeader>
            <CardContent>
              {courseSections && courseSections.length > 0 ? (
                <Box sx={{ overflowX: 'auto' }}>
                  <Box component="table" sx={{ width: '100%' }}>
                    <thead>
                      <Box component="tr" sx={{ borderBottom: 1, borderColor: 'divider' }}>
                        <TableCell component="th" sx={{ textAlign: 'left', py: 1, px: 2 }}>Course</TableCell>
                        <TableCell component="th" sx={{ textAlign: 'left', py: 1, px: 2 }}>Section</TableCell>
                        <TableCell component="th" sx={{ textAlign: 'left', py: 1, px: 2 }}>Enrollment</TableCell>
                        <TableCell component="th" sx={{ textAlign: 'left', py: 1, px: 2 }}>Status</TableCell>
                      </Box>
                    </thead>
                    <tbody>
                      {courseSections.map((section: CourseSection) => (
                        <Box component="tr" key={section.id} sx={{ borderBottom: 1, borderColor: 'divider', '&:hover': { bgcolor: 'action.hover' } }}>
                          <TableCell sx={{ py: 1, px: 2 }}>
                            <Box component="p" sx={{ fontWeight: 500 }}>{section.university_courses?.name || "N/A"}</Box>
                            <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>{section.university_courses?.code}</Box>
                          </TableCell>
                          <TableCell sx={{ py: 1, px: 2 }}>{section.section_number}</TableCell>
                          <TableCell sx={{ py: 1, px: 2 }}>
                            {section.current_enrollment}/{section.max_enrollment}
                          </TableCell>
                          <TableCell sx={{ py: 1, px: 2 }}>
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
                          </TableCell>
                        </Box>
                      ))}
                    </tbody>
                  </Box>
                </Box>
              ) : courseSectionPage?.period ? (
                <Box sx={{ textAlign: 'center', py: 4, color: 'text.secondary' }}>
                  <SchoolIcon sx={{ height: 48, width: 48, mx: 'auto', mb: 1, opacity: 0.5 }} />
                  <p>No course sections for current semester</p>
                </Box>
              ) : (
                <Box sx={{ textAlign: 'center', py: 4, color: 'text.secondary' }}>
                  <SchoolIcon sx={{ height: 48, width: 48, mx: 'auto', mb: 1, opacity: 0.5 }} />
                  <p>Current semester unavailable</p>
                  <Box component="p" sx={{ fontSize: '0.875rem' }}>Configure a current academic year and semester before using this view.</Box>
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
            <CardContent>
              <Box sx={{ textAlign: 'center', py: 6, color: 'text.secondary', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 1 }}>
                <AccessTimeIcon sx={{ height: 48, width: 48, opacity: 0.5 }} />
                <p>Approval queue unavailable.</p>
                <Box component="p" sx={{ fontSize: '0.875rem' }}>No authoritative approval source is connected for this role.</Box>
              </Box>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </Box>
  );
}
