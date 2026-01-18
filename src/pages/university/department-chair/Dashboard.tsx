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
      const { error } = await supabase
        .from("course_sections")
        .update({ instructor_id: instructorId })
        .eq("id", sectionId);

      if (error) throw error;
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
      const { error } = await supabase
        .from("course_sections")
        .insert({
          tenant_id: tenantId,
          course_id: courseId,
          section_number: sectionNumber,
          semester: selectedSemester,
          academic_year_id: "00000000-0000-0000-0000-000000000000", // Placeholder - should be selected
          max_enrollment: 50,
          status: "open",
        });

      if (error) throw error;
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
    <div className="container mx-auto p-6 space-y-6">
      {/* Header */}
      <div className="flex justify-between items-start">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Department Chair Dashboard</h1>
          <p className="text-muted-foreground">
            Manage courses, schedules, and staff assignments
          </p>
        </div>
        <div className="flex gap-2">
          <Select value={selectedSemester} onValueChange={setSelectedSemester}>
            <SelectTrigger className="w-40">
              <SelectValue placeholder="Semester" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="fall">Fall Semester</SelectItem>
              <SelectItem value="spring">Spring Semester</SelectItem>
              <SelectItem value="summer">Summer Session</SelectItem>
            </SelectContent>
          </Select>
          <Button>
            <DescriptionIcon className="mr-2 h-4 w-4" />
            Generate Report
          </Button>
        </div>
      </div>

      {/* Stats Grid */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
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
          <TabsTrigger value="overview">Course Overview</TabsTrigger>
          <TabsTrigger value="scheduling">Scheduling</TabsTrigger>
          <TabsTrigger value="staff">Staff Allocation</TabsTrigger>
          <TabsTrigger value="reports">Reports</TabsTrigger>
        </TabsList>

        <TabsContent value="overview" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <MenuBookIcon className="h-5 w-5" />
                Courses & Sections
              </CardTitle>
              <CardDescription>Manage department courses and their sections</CardDescription>
            </CardHeader>
            <CardContent>
              {coursesLoading ? (
                <p>Loading courses...</p>
              ) : courses && courses.length > 0 ? (
                <div className="space-y-4">
                  {courses.map((course: Course) => (
                    <div key={course.id} className="border rounded-lg p-4">
                      <div className="flex justify-between items-start mb-3">
                        <div>
                          <h4 className="font-medium">{course.name}</h4>
                          <p className="text-sm text-muted-foreground">
                            {course.code} • {course.credits} credits
                          </p>
                        </div>
                        <Badge variant={course.is_active ? "default" : "secondary"}>
                          {course.course_sections?.length || 0} sections
                        </Badge>
                      </div>

                      {course.course_sections && course.course_sections.length > 0 ? (
                        <div className="grid gap-2 md:grid-cols-2 lg:grid-cols-3">
                          {course.course_sections.map((section: Section) => (
                            <div
                              key={section.id}
                              className="bg-muted/50 p-3 rounded-md"
                            >
                              <div className="flex justify-between items-center mb-2">
                                <span className="font-medium">
                                  Section {section.section_number}
                                </span>
                                <Badge
                                  variant={
                                    section.status === "open"
                                      ? "default"
                                      : section.status === "closed"
                                      ? "secondary"
                                      : "destructive"
                                  }
                                  className="text-xs"
                                >
                                  {section.status}
                                </Badge>
                              </div>
                              <div className="text-sm text-muted-foreground mb-2">
                                Enrollment: {section.current_enrollment}/{section.max_enrollment}
                              </div>
                              <Progress
                                value={(section.current_enrollment / section.max_enrollment) * 100}
                                className="h-1.5"
                              />
                              {!section.instructor_id && (
                                <div className="flex items-center gap-1 mt-2 text-orange-600 text-xs">
                                  <ErrorIcon className="h-3 w-3" />
                                  No instructor assigned
                                </div>
                              )}
                            </div>
                          ))}
                        </div>
                      ) : (
                        <div className="text-sm text-muted-foreground flex items-center gap-2">
                          <AccessTimeIcon className="h-4 w-4" />
                          No sections created for this semester
                          <Button
                            variant="link"
                            size="sm"
                            onClick={() => createSectionMutation.mutate({ courseId: course.id, sectionNumber: "A" })}
                          >
                            Create Section
                          </Button>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              ) : (
                <div className="text-center py-8 text-muted-foreground">
                  <MenuBookIcon className="h-12 w-12 mx-auto mb-2 opacity-50" />
                  <p>No courses in department</p>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="scheduling">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <CalendarTodayIcon className="h-5 w-5" />
                Course Scheduling
              </CardTitle>
              <CardDescription>Set class times and rooms for sections</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="grid gap-4">
                <div className="text-sm text-muted-foreground">
                  Select a course section from the overview to schedule class times.
                </div>
                {/* Schedule grid would go here - using actual timetable data */}
                <div className="border rounded-lg p-4">
                  <h4 className="font-medium mb-2">Weekly Schedule</h4>
                  <div className="grid grid-cols-6 gap-1 text-xs">
                    <div className="font-medium">Time</div>
                    <div className="font-medium text-center">Mon</div>
                    <div className="font-medium text-center">Tue</div>
                    <div className="font-medium text-center">Wed</div>
                    <div className="font-medium text-center">Thu</div>
                    <div className="font-medium text-center">Fri</div>
                    {["8:00", "9:00", "10:00", "11:00", "12:00", "14:00", "15:00", "16:00"].map((time) => (
                      <>
                        <div key={time} className="py-2 border-t">{time}</div>
                        {[1, 2, 3, 4, 5].map((day) => (
                          <div
                            key={`${time}-${day}`}
                            className="py-2 border-t border-l text-center hover:bg-muted cursor-pointer"
                          >
                            -
                          </div>
                        ))}
                      </>
                    ))}
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="staff">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <PeopleIcon className="h-5 w-5" />
                Staff Allocation
              </CardTitle>
              <CardDescription>Assign lecturers to course sections</CardDescription>
            </CardHeader>
            <CardContent>
              {staffMembers && staffMembers.length > 0 ? (
                <div className="space-y-4">
                  <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                    {staffMembers.map((staff: Staff) => (
                      <div key={staff.id} className="border rounded-lg p-4">
                        <div className="flex items-center gap-3">
                          <div className="h-10 w-10 rounded-full bg-muted flex items-center justify-center">
                            <PeopleIcon className="h-5 w-5" />
                          </div>
                          <div>
                            <p className="font-medium">{staff.users?.email?.split("@")[0] || "Staff Member"}</p>
                            <p className="text-sm text-muted-foreground">{staff.users?.email}</p>
                          </div>
                        </div>
                        <div className="mt-3 flex items-center gap-2">
                          <CheckCircleIcon className="h-4 w-4 text-green-600" />
                          <span className="text-sm">Available for assignment</span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ) : (
                <div className="text-center py-8 text-muted-foreground">
                  <PeopleIcon className="h-12 w-12 mx-auto mb-2 opacity-50" />
                  <p>No staff members in department</p>
                  <Button variant="link" className="mt-2">
                    <PersonAddIcon className="mr-2 h-4 w-4" />
                    Add Staff Member
                  </Button>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="reports">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <BarChartIcon className="h-5 w-5" />
                Department Reports
              </CardTitle>
              <CardDescription>Generate and view department analytics</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="grid gap-4 md:grid-cols-3">
                <Button variant="outline" className="h-20 flex-col">
                  <DescriptionIcon className="h-6 w-6 mb-2" />
                  Enrollment Report
                </Button>
                <Button variant="outline" className="h-20 flex-col">
                  <BarChartIcon className="h-6 w-6 mb-2" />
                  Grade Distribution
                </Button>
                <Button variant="outline" className="h-20 flex-col">
                  <PeopleIcon className="h-6 w-6 mb-2" />
                  Staff Workload
                </Button>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
