/**
 * Course Offerings
 * View and manage course offerings for tertiary education
 */

import { useState } from "react";
import { ErrorState } from "@/components/shared/ErrorState";
import SchoolIcon from "@mui/icons-material/School";
import MenuBookIcon from "@mui/icons-material/MenuBook";
import CalendarTodayIcon from "@mui/icons-material/CalendarToday";
import CircularProgress from "@mui/material/CircularProgress";
import { PageHeader } from "@/components/shared/PageHeader";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { useCourseOfferings, usePrograms } from "@/hooks/queries/useTertiaryTVET";

import Box from "@mui/material/Box";

interface CourseOffering { id: string; course_code: string; course_name: string; credits: number; semester: number; instructor_name?: string; capacity?: number; enrolled?: number; schedule?: string; }

/**
 * GET /university/course-offerings returns course_offerings rows with a nested
 * `courses` relation and flat max_enrollment/current_enrollment/schedule_details
 * — NOT the flat shape the table reads. Bridge the two here (mirrors
 * toCatalogProgram in lib/api/tertiary) so rows aren't blank. credits/instructor
 * populate only once the backend include adds courses.credit_hours + a staff join.
 */
interface RawOffering { id: string; semester?: number; credit_hours?: number | null; max_enrollment?: number | null; current_enrollment?: number | null; venue?: string | null; schedule_details?: string | null; courses?: { course_code?: string; course_name?: string; credit_hours?: number | null } | null; staff?: { first_name?: string | null; last_name?: string | null } | null; }

function toOffering(row: RawOffering): CourseOffering {
  const name = `${row.staff?.first_name ?? ''} ${row.staff?.last_name ?? ''}`.trim();
  return {
    id: row.id,
    course_code: row.courses?.course_code ?? '',
    course_name: row.courses?.course_name ?? '',
    credits: row.courses?.credit_hours ?? row.credit_hours ?? 0,
    semester: row.semester ?? 0,
    instructor_name: name || undefined,
    capacity: row.max_enrollment ?? undefined,
    enrolled: row.current_enrollment ?? 0,
    schedule: row.schedule_details ?? row.venue ?? undefined,
  };
}

export default function CourseOfferingsPage() {
  const [semester, setSemester] = useState<number | undefined>(1);

  const { data: offerings, isLoading, error, refetch } = useCourseOfferings(undefined, semester);
  const { data: programs, isLoading: programsLoading, error: programsError, refetch: refetchPrograms } = usePrograms();

  if (isLoading || programsLoading) {
    return <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '400px' }}><CircularProgress size={32} sx={{ color: 'primary.main' }} /></Box>;
  }


  const readError = error || programsError;
  // INV-TRUTH-001: failed offering/program reads are not zero course, credit,
  // program, or enrolment totals and not a genuinely empty offering table.
  if (readError) {
    return (
      <ErrorState
        error={readError}
        title="Failed to load"
        message="Please try again or contact support."
        retry={() => void Promise.all([refetch(), refetchPrograms()])}
      />
    );
  }
  const typedOfferings = ((offerings as RawOffering[] | undefined) || []).map(toOffering);
  const typedPrograms = (programs || []) as unknown as { id: string; name: string }[];
  const totalCredits = typedOfferings.reduce((sum, o) => sum + (o.credits || 0), 0);
  const totalEnrolled = typedOfferings.reduce((sum, o) => sum + (o.enrolled || 0), 0);

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <PageHeader title="Course Offerings" description="View available courses for the current term" />

      <Box sx={{ gridTemplateColumns: { md: 'repeat(4, 1fr)' } ,  display: 'grid', gap: 2 }}>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Total Courses</CardTitle>
            <MenuBookIcon sx={{ height: 16, width: 16, color: 'primary.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{typedOfferings.length}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Total Credits</CardTitle>
            <SchoolIcon sx={{ height: 16, width: 16, color: 'success.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'green.600' }}>{totalCredits}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Programs</CardTitle>
            <SchoolIcon sx={{ height: 16, width: 16, color: 'secondary.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'purple.600' }}>{typedPrograms.length}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Total Enrolled</CardTitle>
            <CalendarTodayIcon sx={{ height: 16, width: 16, color: 'warning.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'orange.600' }}>{totalEnrolled}</Box></CardContent>
        </Card>
      </Box>

      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
        <Label>Semester</Label>
        <Select value={semester?.toString() || "1"} onValueChange={(v) => setSemester(parseInt(v))}>
          <SelectTrigger sx={{ width: '150px' }}><SelectValue placeholder="Semester" /></SelectTrigger>
          <SelectContent><SelectItem value="1">Semester 1</SelectItem><SelectItem value="2">Semester 2</SelectItem><SelectItem value="3">Summer</SelectItem></SelectContent>
        </Select>
      </Box>

      <Card>
        <CardHeader><CardTitle>Available Courses</CardTitle><CardDescription>{typedOfferings.length} courses</CardDescription></CardHeader>
        <CardContent>
          {typedOfferings.length > 0 ? (
            <Table>
              <TableHeader><TableRow><TableHead>Code</TableHead><TableHead>Course Name</TableHead><TableHead sx={{ textAlign: 'center' }}>Credits</TableHead><TableHead>Instructor</TableHead><TableHead>Schedule</TableHead><TableHead sx={{ textAlign: 'center' }}>Enrollment</TableHead></TableRow></TableHeader>
              <TableBody>
                {typedOfferings.map((offering) => (
                  <TableRow key={offering.id}>
                    <TableCell><Badge variant="outline">{offering.course_code}</Badge></TableCell>
                    <TableCell sx={{ fontWeight: 500 }}>{offering.course_name}</TableCell>
                    <TableCell sx={{ textAlign: 'center' }}>{offering.credits}</TableCell>
                    <TableCell>{offering.instructor_name || "-"}</TableCell>
                    <TableCell>{offering.schedule || "-"}</TableCell>
                    <TableCell sx={{ textAlign: 'center' }}>{offering.enrolled || 0}/{offering.capacity || "∞"}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          ) : (<Box sx={{ textAlign: 'center', py: 6, color: 'text.secondary' }}><MenuBookIcon sx={{ height: 48, width: 48, mx: 'auto', mb: 2, opacity: 0.2 }} /><p>No courses offered</p></Box>)}
        </CardContent>
      </Card>
    </Box>
  );
}
