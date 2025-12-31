/**
 * Teacher My Classes Page
 * View rosters and student summaries for assigned classes
 */

import { useState, useMemo } from "react";
import AssignmentTurnedInIcon from "@mui/icons-material/AssignmentTurnedIn";
import CalendarTodayIcon from "@mui/icons-material/CalendarToday";
import ChevronRightIcon from "@mui/icons-material/ChevronRight";
import DescriptionIcon from "@mui/icons-material/Description";
import ErrorIcon from "@mui/icons-material/Error";
import MenuBookIcon from "@mui/icons-material/MenuBook";
import PeopleIcon from "@mui/icons-material/People";
import SchoolIcon from "@mui/icons-material/School";
import SearchIcon from "@mui/icons-material/Search";
import { useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Input } from "@/components/ui/input";
import { PageHeader } from "@/components/shared/PageHeader";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

interface ClassWithDetails {
  id: string;
  name: string;
  program?: string;
  studentCount: number;
  courses: { id: string; name: string; code: string }[];
}

interface Student {
  id: string;
  admission_number: string;
  profiles?: {
    full_name?: string;
    email?: string;
  } | null;
}

const MyClasses = () => {
  const navigate = useNavigate();
  const { profile, user } = useAuth();
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedClass, setSelectedClass] = useState<ClassWithDetails | null>(null);
  const [rosterDialogOpen, setRosterDialogOpen] = useState(false);

  // Get teacher's classes from timetable_entries
  // Teacher is linked via staff table (teacher_id in timetable_entries refers to staff.id)
  const { data: teacherClasses, isLoading: classesLoading } = useQuery({
    queryKey: ["teacher-my-classes", user?.id, profile?.tenant_id],
    queryFn: async () => {
      if (!user?.id || !profile?.tenant_id) return [];

      // First, get the staff record for this user
      const { data: staffRecord, error: staffError } = await supabase
        .from("staff")
        .select("id")
        .eq("user_id", user.id)
        .maybeSingle();

      if (staffError) {
        console.error("Staff lookup error:", staffError);
        return [];
      }

      if (!staffRecord) {
        console.warn("No staff record found for user - returning empty classes");
        return [];
      }

      // Get all timetable entries for this teacher (staff)
      const { data: entries, error } = await supabase
        .from("timetable_entries")
        .select(`
          class_id,
          subject_id,
          classes(
            id,
            name,
            grade_levels(name)
          ),
          subjects(
            id,
            name,
            code
          )
        `)
        .eq("teacher_id", staffRecord.id);

      if (error) throw error;

      // Group by class and collect subjects (formerly courses)
      const classMap = new Map<string, ClassWithDetails>();

      type EntryWithDetails = {
        class_id: string;
        subject_id: string;
        classes?: {
          id: string;
          name?: string;
          grade_levels?: { name?: string } | null;
        } | null;
        subjects?: {
          id: string;
          name?: string;
          code?: string;
        } | null;
      };

      (entries as EntryWithDetails[] | null)?.forEach((entry) => {
        const classId = entry.class_id;
        if (!entry.classes) return;

        if (!classMap.has(classId)) {
          classMap.set(classId, {
            id: classId,
            name: entry.classes.name || "Unknown",
            program: entry.classes.grade_levels?.name, // Use grade_levels instead of programs
            studentCount: 0,
            courses: [], // Keep as 'courses' for interface compatibility
          });
        }

        const classData = classMap.get(classId)!;
        if (entry.subjects && !classData.courses.find((c) => c.id === entry.subjects!.id)) {
          classData.courses.push({
            id: entry.subjects.id,
            name: entry.subjects.name || "Unknown",
            code: entry.subjects.code || "",
          });
        }
      });

      // Get student counts for each class
      const classIds = Array.from(classMap.keys());
      if (classIds.length > 0) {
        const { data: enrollments } = await supabase
          .from("student_enrollments")
          .select("class_id, student_id")
          .in("class_id", classIds)
          .eq("status", "enrolled");

        const countMap = new Map<string, number>();
        enrollments?.forEach((e) => {
          const count = countMap.get(e.class_id) || 0;
          countMap.set(e.class_id, count + 1);
        });

        classMap.forEach((classData, classId) => {
          classData.studentCount = countMap.get(classId) || 0;
        });
      }

      return Array.from(classMap.values()).sort((a, b) => a.name.localeCompare(b.name));
    },
    enabled: !!user?.id && !!profile?.tenant_id,
  });


  // Get roster for selected class
  const { data: roster, isLoading: rosterLoading } = useQuery({
    queryKey: ["class-roster", selectedClass?.id, profile?.tenant_id],
    queryFn: async () => {
      if (!selectedClass?.id || !profile?.tenant_id) return [];

      const { data, error } = await supabase
        .from("student_enrollments")
        .select(`
          student_id,
          students(
            id,
            admission_number,
            profiles(full_name, email)
          )
        `)
        .eq("class_section_id", selectedClass.id)
        .eq("status", "active")
        .eq("tenant_id", profile.tenant_id);

      if (error) throw error;

      return (data || []).map((e) => e.students).filter(Boolean) as Student[];
    },
    enabled: !!selectedClass?.id && !!profile?.tenant_id && rosterDialogOpen,
  });

  // Filter classes by search
  const filteredClasses = useMemo(() => {
    if (!teacherClasses) return [];
    if (!searchQuery) return teacherClasses;

    const query = searchQuery.toLowerCase();
    return teacherClasses.filter((c) => {
      return (
        c.name.toLowerCase().includes(query) ||
        c.program?.toLowerCase().includes(query) ||
        c.courses.some((course) => course.name.toLowerCase().includes(query))
      );
    });
  }, [teacherClasses, searchQuery]);

  const openRoster = (classData: ClassWithDetails) => {
    setSelectedClass(classData);
    setRosterDialogOpen(true);
  };

  if (classesLoading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-8 w-64" />
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          <Skeleton className="h-48" />
          <Skeleton className="h-48" />
          <Skeleton className="h-48" />
        </div>
      </div>
    );
  }

  if (!teacherClasses || teacherClasses.length === 0) {
    return (
      <div className="space-y-6">
        <PageHeader
          title="My Classes"
          description="View rosters and student summaries for your classes"
        />
        <Alert>
          <ErrorIcon className="h-4 w-4" />
          <AlertDescription>
            No classes assigned. Classes will appear here once you are assigned to teach them.
          </AlertDescription>
        </Alert>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="My Classes"
        description="View rosters and student summaries for your classes"
      />

      {/* Search */}
      <Card>
        <CardContent className="pt-6">
          <div className="relative">
            <SearchIcon className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Search classes or courses..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-10"
            />
          </div>
        </CardContent>
      </Card>

      {/* Class Grid */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {filteredClasses.map((classData) => (
          <Card key={classData.id} className="hover:shadow-md transition-shadow">
            <CardHeader>
              <div className="flex items-start justify-between">
                <div>
                  <CardTitle className="flex items-center gap-2">
                    <SchoolIcon className="h-5 w-5" />
                    {classData.name}
                  </CardTitle>
                  <CardDescription>
                    {classData.program && <span>{classData.program} • </span>}
                    {classData.studentCount} students enrolled
                  </CardDescription>
                </div>
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              {/* Courses taught */}
              <div>
                <h4 className="text-sm font-medium mb-2">Courses</h4>
                <div className="flex flex-wrap gap-1">
                  {classData.courses.map((course) => (
                    <Badge key={course.id} variant="outline" className="text-xs">
                      {course.code || course.name}
                    </Badge>
                  ))}
                </div>
              </div>

              {/* Actions */}
              <div className="space-y-2 pt-2 border-t">
                <Button
                  variant="outline"
                  className="w-full justify-start"
                  onClick={() => openRoster(classData)}
                >
                  <PeopleIcon className="mr-2 h-4 w-4" />
                  View Roster
                  <ChevronRightIcon className="ml-auto h-4 w-4" />
                </Button>
                <Button
                  variant="outline"
                  className="w-full justify-start"
                  onClick={() => navigate(`/teacher/attendance?class=${classData.id}`)}
                >
                  <CalendarTodayIcon className="mr-2 h-4 w-4" />
                  Mark Attendance
                  <ChevronRightIcon className="ml-auto h-4 w-4" />
                </Button>
                <Button
                  variant="outline"
                  className="w-full justify-start"
                  onClick={() => navigate(`/teacher/grade-entry?class=${classData.id}`)}
                >
                  <AssignmentTurnedInIcon className="mr-2 h-4 w-4" />
                  Grade Entry
                  <ChevronRightIcon className="ml-auto h-4 w-4" />
                </Button>
                <Button
                  variant="outline"
                  className="w-full justify-start"
                  onClick={() => navigate(`/teacher/assignments?class=${classData.id}`)}
                >
                  <DescriptionIcon className="mr-2 h-4 w-4" />
                  Assignments
                  <ChevronRightIcon className="ml-auto h-4 w-4" />
                </Button>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Roster Dialog */}
      <Dialog open={rosterDialogOpen} onOpenChange={setRosterDialogOpen}>
        <DialogContent className="max-w-2xl max-h-[80vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <PeopleIcon className="h-5 w-5" />
              Class Roster - {selectedClass?.name}
            </DialogTitle>
            <DialogDescription>
              {selectedClass?.studentCount} students enrolled
              {selectedClass?.program && ` • ${selectedClass.program}`}
            </DialogDescription>
          </DialogHeader>
          <div className="py-4">
            {rosterLoading ? (
              <div className="flex items-center justify-center py-8">
                <div className="animate-spin h-8 w-8 border-2 border-primary border-t-transparent rounded-full" />
              </div>
            ) : roster && roster.length > 0 ? (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>#</TableHead>
                    <TableHead>Admission No.</TableHead>
                    <TableHead>Student Name</TableHead>
                    <TableHead>Email</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {roster.map((student, index) => (
                    <TableRow key={student.id}>
                      <TableCell className="font-mono text-muted-foreground">
                        {index + 1}
                      </TableCell>
                      <TableCell className="font-mono">
                        {student.admission_number}
                      </TableCell>
                      <TableCell className="font-medium">
                        {student.profiles?.full_name || "Unknown"}
                      </TableCell>
                      <TableCell className="text-muted-foreground">
                        {student.profiles?.email || "—"}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            ) : (
              <Alert>
                <ErrorIcon className="h-4 w-4" />
                <AlertDescription>No students enrolled in this class.</AlertDescription>
              </Alert>
            )}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default MyClasses;
