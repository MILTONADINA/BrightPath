import { useState } from "react";
import AccessTimeIcon from "@mui/icons-material/AccessTime";
import AssignmentTurnedInIcon from "@mui/icons-material/AssignmentTurnedIn";
import CalendarTodayIcon from "@mui/icons-material/CalendarToday";
import DescriptionIcon from "@mui/icons-material/Description";
import EditIcon from "@mui/icons-material/Edit";
import MenuBookIcon from "@mui/icons-material/MenuBook";
import PeopleIcon from "@mui/icons-material/People";
import SchoolIcon from "@mui/icons-material/School";
import UploadIcon from "@mui/icons-material/Upload";
import VisibilityIcon from "@mui/icons-material/Visibility";
import { ErrorState } from "@/components/shared/ErrorState";
import { useAuth } from "@/contexts/AuthContext";
import { useLecturerCourses, type CourseSection } from "@/hooks/useUniversity";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { format } from "date-fns";
import { useTranslation } from "react-i18next";

export default function LecturerDashboard() {
  const { t } = useTranslation('pages');
  const { user, tenantId, error: authError } = useAuth();
  const [activeTab, setActiveTab] = useState("courses");

  // Use hooks instead of inline queries
  const { data: myCourses, isLoading: myCoursesLoading, error: myCoursesError } = useLecturerCourses(tenantId, user?.id);
  
  // Placeholder for upcoming classes (would need dedicated hook)
  const upcomingClasses: unknown[] = [];
  
  // Placeholder for pending grades (would need dedicated hook)
  const pendingGrades = 0;

  // Calculate stats from course data
  const totalStudents = myCourses?.reduce(
    (acc: number, course: { current_enrollment?: number }) => acc + (course.current_enrollment || 0),
    0
  ) || 0;

  const statCards = [
    { label: "My Courses", value: myCourses?.length || 0, icon: MenuBookIcon, color: "text-blue-600" },
    { label: "Total Students", value: totalStudents, icon: PeopleIcon, color: "text-green-600" },
    { label: "Pending Grades", value: pendingGrades || 0, icon: AssignmentTurnedInIcon, color: "text-orange-600" },
    { label: "Today's Classes", value: upcomingClasses?.length || 0, icon: CalendarTodayIcon, color: "text-purple-600" },
  ];

  return (
    <div className="container mx-auto p-6 space-y-6">
      {/* Header */}
      <div className="flex justify-between items-start">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Lecturer Dashboard</h1>
          <p className="text-muted-foreground">
            Welcome, {user?.email?.split("@")[0]}. Manage your courses and students.
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline">
            <UploadIcon className="mr-2 h-4 w-4" />
            Upload Materials
          </Button>
          <Button>
            <AssignmentTurnedInIcon className="mr-2 h-4 w-4" />
            Enter Grades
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
              <div className="text-2xl font-bold">{stat.value}</div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Main Content */}
      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList>
          <TabsTrigger value="courses">My Courses</TabsTrigger>
          <TabsTrigger value="schedule">Schedule</TabsTrigger>
          <TabsTrigger value="grades">Grades</TabsTrigger>
          <TabsTrigger value="materials">Course Materials</TabsTrigger>
        </TabsList>

        <TabsContent value="courses" className="space-y-4">
          {coursesLoading ? (
            <Card>
              <CardContent className="py-8 text-center">Loading courses...</CardContent>
            </Card>
          ) : myCourses && myCourses.length > 0 ? (
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              {myCourses.map((section: CourseSection) => (
                <Card key={section.id} className="hover:shadow-md transition-shadow">
                  <CardHeader>
                    <div className="flex justify-between items-start">
                      <div>
                        <CardTitle className="text-lg">
                          {section.university_courses?.name || "Course"}
                        </CardTitle>
                        <CardDescription>
                          {section.university_courses?.code} - Section {section.section_number}
                        </CardDescription>
                      </div>
                      <Badge>{section.university_courses?.credits || 3} CR</Badge>
                    </div>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    {/* Enrollment Progress */}
                    <div>
                      <div className="flex justify-between text-sm mb-1">
                        <span>Enrollment</span>
                        <span>
                          {section.current_enrollment}/{section.max_enrollment}
                        </span>
                      </div>
                      <Progress
                        value={(section.current_enrollment / section.max_enrollment) * 100}
                        className="h-2"
                      />
                    </div>

                    {/* Quick Actions */}
                    <div className="flex gap-2">
                      <Button variant="outline" size="sm" className="flex-1">
                        <VisibilityIcon className="h-4 w-4 mr-1" />
                        View
                      </Button>
                      <Button variant="outline" size="sm" className="flex-1">
                        <PeopleIcon className="h-4 w-4 mr-1" />
                        Roster
                      </Button>
                      <Button variant="outline" size="sm" className="flex-1">
                        <EditIcon className="h-4 w-4 mr-1" />
                        Grades
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          ) : (
            <Card>
              <CardContent className="py-12 text-center">
                <MenuBookIcon className="h-16 w-16 mx-auto mb-4 opacity-50" />
                <h3 className="text-lg font-medium mb-2">No Courses Assigned</h3>
                <p className="text-muted-foreground">
                  You don't have any courses assigned for this semester.
                </p>
              </CardContent>
            </Card>
          )}
        </TabsContent>

        <TabsContent value="schedule">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <CalendarTodayIcon className="h-5 w-5" />
                Weekly Schedule
              </CardTitle>
              <CardDescription>Your teaching schedule for this week</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="text-center py-8 text-muted-foreground">
                <CalendarTodayIcon className="h-12 w-12 mx-auto mb-2 opacity-50" />
                {/* <p>Weekly schedule view coming soon</p> */}
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="grades">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <AssignmentTurnedInIcon className="h-5 w-5" />
                Grade Entry
              </CardTitle>
              <CardDescription>Enter and manage student grades</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                <div className="flex gap-4">
                  <Button>
                    <DescriptionIcon className="mr-2 h-4 w-4" />
                    CAT Grades
                  </Button>
                  <Button variant="outline">
                    <DescriptionIcon className="mr-2 h-4 w-4" />
                    Assignment Grades
                  </Button>
                  <Button variant="outline">
                    <DescriptionIcon className="mr-2 h-4 w-4" />
                    Final Exam Grades
                  </Button>
                </div>
                <p className="text-muted-foreground">
                  Select a course from "My Courses" tab to enter grades for students.
                </p>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="materials">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <UploadIcon className="h-5 w-5" />
                Course Materials
              </CardTitle>
              <CardDescription>Upload and manage learning materials</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="text-center py-8">
                <UploadIcon className="h-12 w-12 mx-auto mb-4 opacity-50" />
                <p className="text-muted-foreground mb-4">
                  Upload lecture notes, slides, and other materials
                </p>
                <Button>
                  <UploadIcon className="mr-2 h-4 w-4" />
                  Upload Materials
                </Button>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
