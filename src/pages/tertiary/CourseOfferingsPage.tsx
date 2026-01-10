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
import { useTranslation } from "react-i18next";

interface CourseOffering { id: string; course_code: string; course_name: string; credits: number; semester: number; instructor_name?: string; capacity?: number; enrolled?: number; schedule?: string; }

export default function CourseOfferingsPage() {
  const { t } = useTranslation('pages');
  const [semester, setSemester] = useState<number | undefined>(1);

  const { data: offerings, isLoading, error: offeringsError } = useCourseOfferings(undefined, semester);
  const { data: programs, error: programsError } = usePrograms();

  if (isLoading) {
    return <div className="flex items-center justify-center min-h-[400px]"><CircularProgress className="h-8 w-8 animate-spin text-primary" /></div>;
  }


  // Error state
  if (error) {
    return (
      <ErrorState
        error={error}
        title="Failed to load"
        message="Please try again or contact support."
      />
    );
  }
  const typedOfferings = (offerings || []) as unknown as CourseOffering[];
  const typedPrograms = (programs || []) as unknown as { id: string; name: string }[];
  const totalCredits = typedOfferings.reduce((sum, o) => sum + (o.credits || 0), 0);
  const totalEnrolled = typedOfferings.reduce((sum, o) => sum + (o.enrolled || 0), 0);

  return (
    <div className="space-y-6">
      <PageHeader title="Course Offerings" description="View available courses for the current term" />

      <div className="grid gap-4 md:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Courses</CardTitle>
            <MenuBookIcon className="h-4 w-4 text-blue-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold">{typedOfferings.length}</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Credits</CardTitle>
            <SchoolIcon className="h-4 w-4 text-green-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold text-green-600">{totalCredits}</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Programs</CardTitle>
            <SchoolIcon className="h-4 w-4 text-purple-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold text-purple-600">{typedPrograms.length}</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Enrolled</CardTitle>
            <CalendarTodayIcon className="h-4 w-4 text-orange-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold text-orange-600">{totalEnrolled}</div></CardContent>
        </Card>
      </div>

      <div className="space-y-2">
        <Label>Semester</Label>
        <Select value={semester?.toString() || "1"} onValueChange={(v) => setSemester(parseInt(v))}>
          <SelectTrigger className="w-[150px]"><SelectValue placeholder="Semester" /></SelectTrigger>
          <SelectContent><SelectItem value="1">Semester 1</SelectItem><SelectItem value="2">Semester 2</SelectItem><SelectItem value="3">Summer</SelectItem></SelectContent>
        </Select>
      </div>

      <Card>
        <CardHeader><CardTitle>Available Courses</CardTitle><CardDescription>{typedOfferings.length} courses</CardDescription></CardHeader>
        <CardContent>
          {typedOfferings.length > 0 ? (
            <Table>
              <TableHeader><TableRow><TableHead>Code</TableHead><TableHead>Course Name</TableHead><TableHead className="text-center">Credits</TableHead><TableHead>Instructor</TableHead><TableHead>Schedule</TableHead><TableHead className="text-center">Enrollment</TableHead></TableRow></TableHeader>
              <TableBody>
                {typedOfferings.map((offering) => (
                  <TableRow key={offering.id}>
                    <TableCell><Badge variant="outline">{offering.course_code}</Badge></TableCell>
                    <TableCell className="font-medium">{offering.course_name}</TableCell>
                    <TableCell className="text-center">{offering.credits}</TableCell>
                    <TableCell>{offering.instructor_name || "-"}</TableCell>
                    <TableCell>{offering.schedule || "-"}</TableCell>
                    <TableCell className="text-center">{offering.enrolled || 0}/{offering.capacity || "∞"}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          ) : (<div className="text-center py-12 text-muted-foreground"><MenuBookIcon className="h-12 w-12 mx-auto mb-4 opacity-20" /><p>No courses offered</p></div>)}
        </CardContent>
      </Card>
    </div>
  );
}
