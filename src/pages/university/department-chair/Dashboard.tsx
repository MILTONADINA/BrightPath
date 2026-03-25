import { useState } from "react";
import AccessTimeIcon from "@mui/icons-material/AccessTime";
import BarChartIcon from "@mui/icons-material/BarChart";
import CalendarTodayIcon from "@mui/icons-material/CalendarToday";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import DescriptionIcon from "@mui/icons-material/Description";
import ErrorIcon from "@mui/icons-material/Error";
import MenuBookIcon from "@mui/icons-material/MenuBook";
import PeopleIcon from "@mui/icons-material/People";
import PersonAddIcon from "@mui/icons-material/PersonAdd";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { assignInstructorToSection, createCourseSection } from "@/lib/api/university";
import { useAuth } from "@/contexts/AuthContext";
import { useDeptChairStats, useDeptCourses, useDeptStaff } from "@/hooks/useUniversity";
import type { Course, StaffMember } from "@/hooks/useUniversity";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useToast } from "@/hooks/useToast";
import { format } from "date-fns";
import { useTranslation } from "react-i18next";
import Box from "@mui/material/Box";

export default function DepartmentChairDashboard() {
  const { t } = useTranslation('pages');
  const { tenantId } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [activeTab, setActiveTab] = useState("overview");
  const [selectedSemester, setSelectedSemester] = useState("fall");

  // Use hooks instead of inline queries
  const { data: stats, isLoading } = useDeptChairStats(tenantId);
  const { data: courses } = useDeptCourses(tenantId);
  const { data: staffMembers } = useDeptStaff(tenantId);

  // Mutation for assigning instructor to section
  const assignInstructorMutation = useMutation({
    mutationFn: async ({ sectionId, instructorId }: { sectionId: string; instructorId: string }) => {
      await assignInstructorToSection(sectionId, instructorId);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["dept-courses"] });
      toast({
        title: "Instructor Assigned",
        description: "The instructor has been assigned to the course section.",
      });
    },
    onError: (error) => {
      toast({
        title: "Error",
        description: `Failed to assign instructor: ${error.message}`,
        variant: "destructive",
      });
    },
  });

  // Mutation for creating new section
  const createSectionMutation = useMutation({
    mutationFn: async ({ courseId, sectionNumber }: { courseId: string; sectionNumber: string }) => {
      await createCourseSection({
        courseId,
        sectionNumber,
        semester: selectedSemester,
        academicYearId: "00000000-0000-0000-0000-000000000000",
        maxEnrollment: 50,
        status: "open",
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["dept-courses"] });
      toast({
        title: "Section Created",
        description: "New course section has been created.",
      });
    },
    onError: (error) => {
      toast({
        title: "Error",
        description: `Failed to create section: ${error.message}`,
        variant: "destructive",
      });
    },
  });

  const statCards = [
    { label: "Active Courses", value: stats?.courses || 0, icon: MenuBookIcon, color: "text-blue-600" },
    { label: "Course Sections", value: stats?.sections || 0, icon: CalendarTodayIcon, color: "text-green-600" },
    { label: "Staff Members", value: stats?.staff || 0, icon: PeopleIcon, color: "text-purple-600" },
    { label: "Total Enrollments", value: stats?.enrollments || 0, icon: BarChartIcon, color: "text-orange-600" },
  ];

  return (
    <Box sx={{ maxWidth: 'lg', mx: 'auto', px: 2, p: 3, display: 'flex', flexDirection: 'column', gap: 3 }}>
      {/* Header */}
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
        <div>
          <Box component="h1" className="tracking-tight" sx={{ fontSize: '1.875rem', fontWeight: 700 }}>Department Chair Dashboard</Box>
          <Box component="p" sx={{ color: 'text.secondary' }}>
            Manage courses, schedules, and staff assignments
          </Box>
        </div>
        <Box sx={{ display: 'flex', gap: 1 }}>
          <Select value={selectedSemester} onValueChange={setSelectedSemester}>
            <SelectTrigger sx={{ width: 160 }}>
              <SelectValue placeholder="Semester" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="fall">Fall Semester</SelectItem>
              <SelectItem value="spring">Spring Semester</SelectItem>
              <SelectItem value="summer">Summer Session</SelectItem>
            </SelectContent>
          </Select>
          <Button>
            <DescriptionIcon sx={{ mr: 1, height: 16, width: 16 }} />
            Generate Report
          </Button>
        </Box>
      </Box>

      {/* Stats Grid */}
      <Box sx={{ gridTemplateColumns: { lg: 'repeat(4, 1fr)' } ,  display: 'grid', gap: 2 }}>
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
          <TabsTrigger value="overview">Course Overview</TabsTrigger>
          <TabsTrigger value="scheduling">Scheduling</TabsTrigger>
          <TabsTrigger value="staff">Staff Allocation</TabsTrigger>
          <TabsTrigger value="reports">Reports</TabsTrigger>
        </TabsList>

        <TabsContent value="overview" sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <Card>
            <CardHeader>
              <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                <MenuBookIcon sx={{ height: 20, width: 20 }} />
                Courses & Sections
              </CardTitle>
              <CardDescription>Manage department courses and their sections</CardDescription>
            </CardHeader>
            <CardContent>
              {coursesLoading ? (
                <p>Loading courses...</p>
              ) : courses && courses.length > 0 ? (
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                  {courses.map((course: Course) => (
                    <Box key={course.id} sx={{ border: 1, borderColor: 'divider', borderRadius: '8px', p: 2 }}>
                      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', mb: 1.5 }}>
                        <div>
                          <Box component="h4" sx={{ fontWeight: 500 }}>{course.name}</Box>
                          <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                            {course.code} • {course.credits} credits
                          </Box>
                        </div>
                        <Badge variant={course.is_active ? "default" : "secondary"}>
                          {course.course_sections?.length || 0} sections
                        </Badge>
                      </Box>

                      {course.course_sections && course.course_sections.length > 0 ? (
                        <Box sx={{ gridTemplateColumns: { lg: 'repeat(3, 1fr)' } ,  display: 'grid', gap: 1 }}>
                          {course.course_sections.map((section: Section) => (
                            <Box
                              key={section.id} className="bg-muted/50" sx={{ p: 1.5, borderRadius: '6px' }}>
                              <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 1 }}>
                                <Box component="span" sx={{ fontWeight: 500 }}>
                                  Section {section.section_number}
                                </Box>
                                <Badge
                                  variant={
                                    section.status === "open"
                                      ? "default"
                                      : section.status === "closed"
                                      ? "secondary"
                                      : "destructive"
                                  }
                                  sx={{ fontSize: '0.75rem' }}
                                >
                                  {section.status}
                                </Badge>
                              </Box>
                              <Box sx={{ fontSize: '0.875rem', color: 'text.secondary', mb: 1 }}>
                                Enrollment: {section.current_enrollment}/{section.max_enrollment}
                              </Box>
                              <Progress
                                value={(section.current_enrollment / section.max_enrollment) * 100}
                                sx={{ height: 6 }}
                              />
                              {!section.instructor_id && (
                                <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5, mt: 1, color: 'orange.600', fontSize: '0.75rem' }}>
                                  <ErrorIcon sx={{ height: 12, width: 12 }} />
                                  No instructor assigned
                                </Box>
                              )}
                            </Box>
                          ))}
                        </Box>
                      ) : (
                        <Box sx={{ fontSize: '0.875rem', color: 'text.secondary', display: 'flex', alignItems: 'center', gap: 1 }}>
                          <AccessTimeIcon sx={{ height: 16, width: 16 }} />
                          No sections created for this semester
                          <Button
                            variant="link"
                            size="sm"
                            onClick={() => createSectionMutation.mutate({ courseId: course.id, sectionNumber: "A" })}
                          >
                            Create Section
                          </Button>
                        </Box>
                      )}
                    </Box>
                  ))}
                </Box>
              ) : (
                <Box sx={{ textAlign: 'center', py: 4, color: 'text.secondary' }}>
                  <MenuBookIcon sx={{ height: 48, width: 48, mx: 'auto', mb: 1, opacity: 0.5 }} />
                  <p>No courses in department</p>
                </Box>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="scheduling">
          <Card>
            <CardHeader>
              <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                <CalendarTodayIcon sx={{ height: 20, width: 20 }} />
                Course Scheduling
              </CardTitle>
              <CardDescription>Set class times and rooms for sections</CardDescription>
            </CardHeader>
            <CardContent>
              <Box sx={{ display: 'grid', gap: 2 }}>
                <Box sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                  Select a course section from the overview to schedule class times.
                </Box>
                {/* Schedule grid would go here - using actual timetable data */}
                <Box sx={{ border: 1, borderColor: 'divider', borderRadius: '8px', p: 2 }}>
                  <Box component="h4" sx={{ fontWeight: 500, mb: 1 }}>Weekly Schedule</Box>
                  <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(6, minmax(0, 1fr))', gap: 0.5, fontSize: '0.75rem' }}>
                    <Box sx={{ fontWeight: 500 }}>Time</Box>
                    <Box sx={{ fontWeight: 500, textAlign: 'center' }}>Mon</Box>
                    <Box sx={{ fontWeight: 500, textAlign: 'center' }}>Tue</Box>
                    <Box sx={{ fontWeight: 500, textAlign: 'center' }}>Wed</Box>
                    <Box sx={{ fontWeight: 500, textAlign: 'center' }}>Thu</Box>
                    <Box sx={{ fontWeight: 500, textAlign: 'center' }}>Fri</Box>
                    {["8:00", "9:00", "10:00", "11:00", "12:00", "14:00", "15:00", "16:00"].map((time) => (
                      <>
                        <Box key={time} sx={{ py: 1, borderTop: 1, borderColor: 'divider' }}>{time}</Box>
                        {[1, 2, 3, 4, 5].map((day) => (
                          <Box
                            key={`${time}-${day}`} className="hover:bg-muted" sx={{ py: 1, borderTop: 1, borderColor: 'divider', borderLeft: 1, textAlign: 'center', cursor: 'pointer' }}>
                            -
                          </Box>
                        ))}
                      </>
                    ))}
                  </Box>
                </Box>
              </Box>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="staff">
          <Card>
            <CardHeader>
              <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                <PeopleIcon sx={{ height: 20, width: 20 }} />
                Staff Allocation
              </CardTitle>
              <CardDescription>Assign lecturers to course sections</CardDescription>
            </CardHeader>
            <CardContent>
              {staffMembers && staffMembers.length > 0 ? (
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                  <Box sx={{ gridTemplateColumns: { lg: 'repeat(3, 1fr)' } ,  display: 'grid', gap: 2 }}>
                    {staffMembers.map((staff: Staff) => (
                      <Box key={staff.id} sx={{ border: 1, borderColor: 'divider', borderRadius: '8px', p: 2 }}>
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
                          <Box sx={{ height: '40px', width: '40px', borderRadius: '9999px', bgcolor: 'action.hover', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                            <PeopleIcon sx={{ height: 20, width: 20 }} />
                          </Box>
                          <div>
                            <Box component="p" sx={{ fontWeight: 500 }}>{staff.users?.email?.split("@")[0] || "Staff Member"}</Box>
                            <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>{staff.users?.email}</Box>
                          </div>
                        </Box>
                        <Box sx={{ mt: 1.5, display: 'flex', alignItems: 'center', gap: 1 }}>
                          <CheckCircleIcon sx={{ height: 16, width: 16, color: 'success.main' }} />
                          <Box component="span" sx={{ fontSize: '0.875rem' }}>Available for assignment</Box>
                        </Box>
                      </Box>
                    ))}
                  </Box>
                </Box>
              ) : (
                <Box sx={{ textAlign: 'center', py: 4, color: 'text.secondary' }}>
                  <PeopleIcon sx={{ height: 48, width: 48, mx: 'auto', mb: 1, opacity: 0.5 }} />
                  <p>No staff members in department</p>
                  <Button variant="link" sx={{ mt: 1 }}>
                    <PersonAddIcon sx={{ mr: 1, height: 16, width: 16 }} />
                    Add Staff Member
                  </Button>
                </Box>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="reports">
          <Card>
            <CardHeader>
              <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                <BarChartIcon sx={{ height: 20, width: 20 }} />
                Department Reports
              </CardTitle>
              <CardDescription>Generate and view department analytics</CardDescription>
            </CardHeader>
            <CardContent>
              <Box sx={{ gridTemplateColumns: { md: 'repeat(3, 1fr)' } ,  display: 'grid', gap: 2 }}>
                <Button variant="outline" sx={{ height: 80, flexDirection: 'column' }}>
                  <DescriptionIcon sx={{ height: 24, width: 24, mb: 1 }} />
                  Enrollment Report
                </Button>
                <Button variant="outline" sx={{ height: 80, flexDirection: 'column' }}>
                  <BarChartIcon sx={{ height: 24, width: 24, mb: 1 }} />
                  Grade Distribution
                </Button>
                <Button variant="outline" sx={{ height: 80, flexDirection: 'column' }}>
                  <PeopleIcon sx={{ height: 24, width: 24, mb: 1 }} />
                  Staff Workload
                </Button>
              </Box>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </Box>
  );
}
