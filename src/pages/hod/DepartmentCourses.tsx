import { useState } from "react";
import ErrorIcon from "@mui/icons-material/Error";
import MenuBookIcon from "@mui/icons-material/MenuBook";
import PeopleIcon from "@mui/icons-material/People";
import PersonIcon from "@mui/icons-material/Person";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { useAuth } from "@/contexts/AuthContext";
import { useHODDepartment } from "@/hooks/useHODDepartment";
import { toast } from "sonner";

const DepartmentCourses = () => {
  const { profile } = useAuth();
  const { data: department, isLoading: deptLoading } = useHODDepartment();
  const queryClient = useQueryClient();

  // Get department courses
  const { data: courses, isLoading: coursesLoading } = useQuery({
    queryKey: ["department-courses", department?.id, profile?.tenant_id],
    queryFn: async () => {
      if (!department?.id || !profile?.tenant_id) return [];

      const { data, error } = await supabase
        .from("courses")
        .select(`
          id,
          code,
          name,
          description,
          credits,
          level,
          status
        `)
        .eq("department", department.name)
        .eq("tenant_id", profile.tenant_id)
        .order("code");

      if (error) throw error;
      return data || [];
    },
    enabled: !!department?.id && !!profile?.tenant_id,
  });

  // Get department staff (teachers assigned to department courses)
  const { data: staff, isLoading: staffLoading } = useQuery({
    queryKey: ["department-staff", department?.id, profile?.tenant_id],
    queryFn: async () => {
      if (!department?.id || !profile?.tenant_id || !courses) return [];

      // Get unique teacher IDs from timetable_entries
      // teacher_id in timetable_entries references staff.id
      const { data: timetableData, error } = await supabase
        .from("timetable_entries")
        .select(`
          teacher_id,
          subject_id,
          subjects!inner(id, name, code),
          staff!inner(id, user_id, profiles(id, full_name, email))
        `)
        .in("subject_id", courses.map(c => c.id))
        .eq("tenant_id", profile.tenant_id);

      if (error) throw error;

      // Interface for timetable entry with staff info
      interface TimetableEntryWithStaff {
        teacher_id: string | null;
        subject_id?: string | null;
        staff?: {
          id: string;
          user_id?: string | null;
          profiles?: {
            full_name: string | null;
            email?: string | null;
          } | null;
        } | null;
        subjects?: {
          code?: string | null;
          name?: string | null;
        } | null;
      }

      // Group by teacher
      const teacherMap = new Map();
      timetableData?.forEach((entry: TimetableEntryWithStaff) => {
        if (!entry.teacher_id || !entry.staff) return;

        if (!teacherMap.has(entry.teacher_id)) {
          teacherMap.set(entry.teacher_id, {
            id: entry.teacher_id,
            name: entry.staff.profiles?.full_name || "Unknown",
            email: entry.staff.profiles?.email || "",
            courses: new Set(),
          });
        }

        const teacher = teacherMap.get(entry.teacher_id);
        if (entry.subjects) {
          teacher.courses.add(`${entry.subjects.code} - ${entry.subjects.name}`);
        }
      });


      return Array.from(teacherMap.values()).map(t => ({
        ...t,
        courses: Array.from(t.courses),
      }));
    },
    enabled: !!department?.id && !!profile?.tenant_id && !!courses,
  });

  if (deptLoading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-8 w-64" />
        <Skeleton className="h-32 w-full" />
      </div>
    );
  }

  if (!department) {
    return (
      <div className="space-y-6">
        <div>
          <h1 className="text-3xl font-bold">Department Courses & Staff</h1>
          <p className="text-muted-foreground">
            Manage course assignments and department resources
          </p>
        </div>
        <Alert>
          <ErrorIcon className="h-4 w-4" />
          <AlertDescription>
            No department assigned. Please contact the administrator to assign you to a department.
          </AlertDescription>
        </Alert>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold">Department Courses & Staff</h1>
        <p className="text-muted-foreground">
          {department.name} - Manage course assignments and resources
        </p>
      </div>

      {/* Summary Cards */}
      <div className="grid gap-4 md:grid-cols-3">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Department</CardTitle>
            <MenuBookIcon className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{department.name}</div>
            <p className="text-xs text-muted-foreground">
              {department.description || "No description"}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Courses</CardTitle>
            <MenuBookIcon className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{courses?.length || 0}</div>
            <p className="text-xs text-muted-foreground">
              Active department courses
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2"> <CardTitle className="text-sm font-medium">Staff Members</CardTitle>
            <PeopleIcon className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{staff?.length || 0}</div>
            <p className="text-xs text-muted-foreground">
              Teaching department courses
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Courses Table */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <MenuBookIcon className="h-5 w-5" />
            Department Courses
          </CardTitle>
          <CardDescription>All courses in {department.name}</CardDescription>
        </CardHeader>
        <CardContent>
          {coursesLoading ? (
            <div className="space-y-2">
              <Skeleton className="h-12 w-full" />
              <Skeleton className="h-12 w-full" />
              <Skeleton className="h-12 w-full" />
            </div>
          ) : !courses || courses.length === 0 ? (
            <Alert>
              <ErrorIcon className="h-4 w-4" />
              <AlertDescription>
                No courses found for this department.
              </AlertDescription>
            </Alert>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Code</TableHead>
                  <TableHead>Course Name</TableHead>
                  <TableHead>Level</TableHead>
                  <TableHead>Credits</TableHead>
                  <TableHead>Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {courses.map((course) => (
                  <TableRow key={course.id}>
                    <TableCell className="font-mono font-medium">{course.code}</TableCell>
                    <TableCell>
                      <div className="space-y-1">
                        <div className="font-medium">{course.name}</div>
                        {course.description && (
                          <div className="text-xs text-muted-foreground">
                            {course.description}
                          </div>
                        )}
                      </div>
                    </TableCell>
                    <TableCell>{course.level || "—"}</TableCell>
                    <TableCell>{course.credits || "—"}</TableCell>
                    <TableCell>
                      <Badge variant={course.status === "active" ? "default" : "secondary"}>
                        {course.status || "active"}
                      </Badge>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {/* Staff Assignments */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <PeopleIcon className="h-5 w-5" />
            Staff Assignments
          </CardTitle>
          <CardDescription>Teachers assigned to department courses</CardDescription>
        </CardHeader>
        <CardContent>
          {staffLoading ? (
            <div className="space-y-2">
              <Skeleton className="h-12 w-full" />
              <Skeleton className="h-12 w-full" />
            </div>
          ) : !staff || staff.length === 0 ? (
            <Alert>
              <ErrorIcon className="h-4 w-4" />
              <AlertDescription>
                No staff assignments found. Staff will appear here once they are assigned courses in the timetable.
              </AlertDescription>
            </Alert>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Teacher</TableHead>
                  <TableHead>Email</TableHead>
                  <TableHead>Assigned Courses</TableHead>
                  <TableHead className="text-right">Course Count</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {staff.map((teacher: { id: string; name: string; email: string; courses: Set<string> }) => (
                  <TableRow key={teacher.id}>
                    <TableCell>
                      <div className="flex items-center gap-2">
                        <div className="h-8 w-8 rounded-full bg-primary/10 flex items-center justify-center">
                          <PersonIcon className="h-4 w-4" />
                        </div>
                        <div className="font-medium">{teacher.name}</div>
                      </div>
                    </TableCell>
                    <TableCell className="text-muted-foreground">{teacher.email}</TableCell>
                    <TableCell>
                      <div className="flex flex-wrap gap-1">
                        {teacher.courses.slice(0, 3).map((course: string, idx: number) => (
                          <Badge key={idx} variant="outline" className="text-xs">
                            {course}
                          </Badge>
                        ))}
                        {teacher.courses.length > 3 && (
                          <Badge variant="secondary" className="text-xs">
                            +{teacher.courses.length - 3} more
                          </Badge>
                        )}
                      </div>
                    </TableCell>
                    <TableCell className="text-right font-medium">
                      {teacher.courses.length}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
};

export default DepartmentCourses;
