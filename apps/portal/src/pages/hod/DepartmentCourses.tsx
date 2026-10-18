
import ErrorIcon from "@mui/icons-material/Error";
import MenuBookIcon from "@mui/icons-material/MenuBook";
import PeopleIcon from "@mui/icons-material/People";
import PersonIcon from "@mui/icons-material/Person";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";

import { Skeleton } from "@/components/ui/skeleton";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { ErrorState } from "@/components/shared/ErrorState";
import { useAuth } from "@/contexts/AuthContext";
import { fetchDepartmentCourses, fetchDepartmentStaff } from "@/lib/api/hod";
import { useHODDepartment } from "@/hooks/useHODDepartment";

import Box from "@mui/material/Box";

const DepartmentCourses = () => {
  const { profile } = useAuth();
  const {
    data: department,
    isLoading: deptLoading,
    error: deptError,
    refetch: refetchDepartment,
  } = useHODDepartment();
  const _queryClient = useQueryClient();

  // Get department courses
  const {
    data: courses,
    isLoading: coursesLoading,
    error: coursesError,
    refetch: refetchCourses,
  } = useQuery({
    queryKey: ["department-courses", department?.id, profile?.tenant_id],
    queryFn: async () => {
      if (!department?.id || !profile?.tenant_id) return [];
      return fetchDepartmentCourses(department.id);
    },
    enabled: !!department?.id && !!profile?.tenant_id,
  });

  // Get department staff (teachers assigned to department courses)
  const { data: staff, isLoading: staffLoading, error: staffError, refetch: refetchStaff } = useQuery({
    queryKey: ["department-staff", department?.id, profile?.tenant_id],
    queryFn: async () => {
      if (!department?.id || !profile?.tenant_id) return [];
      return fetchDepartmentStaff(department.id);
    },
    enabled: !!department?.id && !!profile?.tenant_id,
  });

  if (deptLoading) {
    return (
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
        <Skeleton sx={{ height: 32, width: 256 }} />
        <Skeleton sx={{ height: 128, width: '100%' }} />
      </Box>
    );
  }

  if (coursesError) {
    return (
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
        <div>
          <Box component="h1" sx={{ fontSize: '1.875rem', fontWeight: 700 }}>Department Courses &amp; Staff</Box>
          <Box component="p" sx={{ color: 'text.secondary' }}>
            Manage course assignments and department resources
          </Box>
        </div>
        <ErrorState error={coursesError} retry={() => { void refetchCourses(); }} />
      </Box>
    );
  }

  // INV-TRUTH-001: a failed GET /hod/department is NOT "no department assigned".
  // Without this branch the `!department` copy below absorbed every outage (5xx,
  // 403, an expired session) and told an assigned HOD to ask an administrator for
  // an assignment they already have. d06f76393 removed that false statement from
  // HODDashboardNew only; INV-VERIFY-013 requires the whole class, so the same
  // guard now sits on every routed page that reads useHODDepartment().
  if (deptError) {
    return (
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
        <div>
          <Box component="h1" sx={{ fontSize: '1.875rem', fontWeight: 700 }}>Department Courses &amp; Staff</Box>
          <Box component="p" sx={{ color: 'text.secondary' }}>
            Manage course assignments and department resources
          </Box>
        </div>
        <ErrorState error={deptError} retry={() => { void refetchDepartment(); }} />
      </Box>
    );
  }

  if (!department) {
    return (
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
        <div>
          <Box component="h1" sx={{ fontSize: '1.875rem', fontWeight: 700 }}>Department Courses &amp; Staff</Box>
          <Box component="p" sx={{ color: 'text.secondary' }}>
            Manage course assignments and department resources
          </Box>
        </div>
        <Alert>
          <ErrorIcon sx={{ height: 16, width: 16 }} />
          <AlertDescription>
            No department assigned. Please contact the administrator to assign you to a department.
          </AlertDescription>
        </Alert>
      </Box>
    );
  }

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <div>
        <Box component="h1" sx={{ fontSize: '1.875rem', fontWeight: 700 }}>Department Courses &amp; Staff</Box>
        <Box component="p" sx={{ color: 'text.secondary' }}>
          {department.name} - Manage course assignments and resources
        </Box>
      </div>

      {/* Summary Cards */}
      <Box sx={{ gridTemplateColumns: { md: 'repeat(3, 1fr)' } ,  display: 'grid', gap: 2 }}>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Department</CardTitle>
            <MenuBookIcon sx={{ height: 16, width: 16, color: 'text.secondary' }} />
          </CardHeader>
          <CardContent>
            <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{department.name}</Box>
            <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
              {department.description || "No description"}
            </Box>
          </CardContent>
        </Card>

        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Total Courses</CardTitle>
            <MenuBookIcon sx={{ height: 16, width: 16, color: 'text.secondary' }} />
          </CardHeader>
          <CardContent>
            <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{courses?.length || 0}</Box>
            <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
              Active department courses
            </Box>
          </CardContent>
        </Card>

        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}> <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Staff Members</CardTitle>
            <PeopleIcon sx={{ height: 16, width: 16, color: 'text.secondary' }} />
          </CardHeader>
          <CardContent>
            <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{staffError ? "\u2014" : staff?.length || 0}</Box>
            <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
              In this department
            </Box>
          </CardContent>
        </Card>
      </Box>

      {/* Courses Table */}
      <Card>
        <CardHeader>
          <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <MenuBookIcon sx={{ height: 20, width: 20 }} />
            Department Courses
          </CardTitle>
          <CardDescription>All courses in {department.name}</CardDescription>
        </CardHeader>
        <CardContent>
          {coursesLoading ? (
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Skeleton sx={{ height: 48, width: '100%' }} />
              <Skeleton sx={{ height: 48, width: '100%' }} />
              <Skeleton sx={{ height: 48, width: '100%' }} />
            </Box>
          ) : !courses || courses.length === 0 ? (
            <Alert>
              <ErrorIcon sx={{ height: 16, width: 16 }} />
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
                  <TableHead>Category</TableHead>
                  <TableHead>Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {courses.map((course) => (
                  <TableRow key={course.id}>
                    <TableCell sx={{ fontFamily: 'monospace', fontWeight: 500 }}>{course.code || "—"}</TableCell>
                    <TableCell sx={{ fontWeight: 500 }}>{course.name}</TableCell>
                    <TableCell>{course.category || "—"}</TableCell>
                    <TableCell>
                      <Badge variant={course.is_active === false ? "secondary" : "default"}>
                        {course.is_active === false ? "inactive" : "active"}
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
          <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <PeopleIcon sx={{ height: 20, width: 20 }} />
            Department Staff
          </CardTitle>
          <CardDescription>Teaching staff in {department.name}</CardDescription>
        </CardHeader>
        <CardContent>
          {staffLoading ? (
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Skeleton sx={{ height: 48, width: '100%' }} />
              <Skeleton sx={{ height: 48, width: '100%' }} />
            </Box>
          ) : staffError ? (
            // INV-TRUTH-001: a failed staff read is not an unstaffed department.
            <ErrorState error={staffError} retry={() => { void refetchStaff(); }} />
          ) : !staff || staff.length === 0 ? (
            <Alert>
              <ErrorIcon sx={{ height: 16, width: 16 }} />
              <AlertDescription>
                No staff members are assigned to this department yet.
              </AlertDescription>
            </Alert>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Teacher</TableHead>
                  <TableHead>Email</TableHead>
                  <TableHead>Designation</TableHead>
                  <TableHead>Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {staff.map((teacher) => (
                  <TableRow key={teacher.id}>
                    <TableCell>
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                        <Box sx={{ height: '32px', width: '32px', borderRadius: '9999px', display: 'flex', alignItems: 'center', justifyContent: 'center', bgcolor: 'primary.light', opacity: 0.1 }}>
                          <PersonIcon sx={{ height: 16, width: 16 }} />
                        </Box>
                        <Box sx={{ fontWeight: 500 }}>{teacher.profiles?.full_name || "—"}</Box>
                      </Box>
                    </TableCell>
                    <TableCell sx={{ color: 'text.secondary' }}>{teacher.profiles?.email || "—"}</TableCell>
                    <TableCell>{teacher.designation || "—"}</TableCell>
                    <TableCell>
                      <Badge variant={teacher.employment_status === "active" ? "default" : "secondary"}>
                        {teacher.employment_status || "—"}
                      </Badge>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </Box>
  );
};

export default DepartmentCourses;
