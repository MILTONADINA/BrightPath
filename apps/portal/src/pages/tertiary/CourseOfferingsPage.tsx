/**
 * Course Offerings
 * View and manage course offerings for tertiary education
 */

import { useDeferredValue, useEffect, useState } from "react";
import { ErrorState } from "@/components/shared/ErrorState";
import SchoolIcon from "@mui/icons-material/School";
import MenuBookIcon from "@mui/icons-material/MenuBook";
import CalendarTodayIcon from "@mui/icons-material/CalendarToday";
import CircularProgress from "@mui/material/CircularProgress";
import TextField from "@mui/material/TextField";
import { PageHeader } from "@/components/shared/PageHeader";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { useCourseOfferingPage } from "@/hooks/queries/useTertiaryTVET";

import Box from "@mui/material/Box";

export default function CourseOfferingsPage() {
  const [semester, setSemester] = useState<number | undefined>(1);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const deferredSearch = useDeferredValue(search.trim());
  const { data, isLoading, error, refetch } = useCourseOfferingPage({
    semester,
    search: deferredSearch || undefined,
    page,
    limit: 25,
  });

  useEffect(() => setPage(1), [semester, deferredSearch]);

  if (isLoading) {
    return <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '400px' }}><CircularProgress size={32} sx={{ color: 'primary.main' }} /></Box>;
  }

  // INV-TRUTH-001: failed offering/program reads are not zero course, credit,
  // program, or enrolment totals and not a genuinely empty offering table.
  if (error) {
    return (
      <ErrorState
        error={error}
        title="Failed to load"
        message="Please try again or contact support."
        retry={() => void refetch()}
      />
    );
  }
  const offerings = data?.data ?? [];
  const summary = data?.summary ?? {
    totalOfferings: 0,
    totalCredits: 0,
    totalEnrolled: 0,
    totalCapacity: 0,
  };
  const meta = data?.meta ?? { total: 0, page: 1, limit: 25, hasMore: false };
  const pageCount = Math.max(1, Math.ceil(meta.total / meta.limit));

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <PageHeader title="Course Offerings" description="View available courses for the current term" />

      <Box sx={{ gridTemplateColumns: { md: 'repeat(4, 1fr)' } ,  display: 'grid', gap: 2 }}>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Total Courses</CardTitle>
            <MenuBookIcon sx={{ height: 16, width: 16, color: 'primary.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{summary.totalOfferings}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Total Credits</CardTitle>
            <SchoolIcon sx={{ height: 16, width: 16, color: 'success.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'green.600' }}>{summary.totalCredits}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Total Capacity</CardTitle>
            <SchoolIcon sx={{ height: 16, width: 16, color: 'secondary.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'purple.600' }}>{summary.totalCapacity}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Total Enrolled</CardTitle>
            <CalendarTodayIcon sx={{ height: 16, width: 16, color: 'warning.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'orange.600' }}>{summary.totalEnrolled}</Box></CardContent>
        </Card>
      </Box>

      <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'end', gap: 2 }}>
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
          <Label>Semester</Label>
          <Select value={semester?.toString() || "1"} onValueChange={(v) => setSemester(parseInt(v))}>
            <SelectTrigger sx={{ width: '150px' }}><SelectValue placeholder="Semester" /></SelectTrigger>
            <SelectContent><SelectItem value="1">Semester 1</SelectItem><SelectItem value="2">Semester 2</SelectItem><SelectItem value="3">Summer</SelectItem></SelectContent>
          </Select>
        </Box>
        <TextField
          label="Search course code or name"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          size="small"
          sx={{ minWidth: 280 }}
        />
      </Box>

      <Card>
        <CardHeader><CardTitle>Available Courses</CardTitle><CardDescription>{meta.total} matching courses</CardDescription></CardHeader>
        <CardContent>
          {offerings.length > 0 ? (
            <Table>
              <TableHeader><TableRow><TableHead>Code</TableHead><TableHead>Course Name</TableHead><TableHead sx={{ textAlign: 'center' }}>Credits</TableHead><TableHead>Instructor</TableHead><TableHead>Schedule</TableHead><TableHead sx={{ textAlign: 'center' }}>Enrollment</TableHead></TableRow></TableHeader>
              <TableBody>
                {offerings.map((offering) => (
                  <TableRow key={offering.id}>
                    <TableCell><Badge variant="outline">{offering.course_code}</Badge></TableCell>
                    <TableCell sx={{ fontWeight: 500 }}>{offering.course_name}</TableCell>
                    <TableCell sx={{ textAlign: 'center' }}>{offering.credit_hours}</TableCell>
                    <TableCell>{offering.instructor_name || "-"}</TableCell>
                    <TableCell>{offering.schedule_details || offering.venue || "-"}</TableCell>
                    <TableCell sx={{ textAlign: 'center' }}>{offering.current_enrollment}/{offering.max_enrollment ?? "∞"}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          ) : (<Box sx={{ textAlign: 'center', py: 6, color: 'text.secondary' }}><MenuBookIcon sx={{ height: 48, width: 48, mx: 'auto', mb: 2, opacity: 0.2 }} /><p>{deferredSearch ? "No matching courses" : "No courses offered"}</p></Box>)}
          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mt: 2 }}>
            <Button variant="outline" disabled={page <= 1} onClick={() => setPage((value) => Math.max(1, value - 1))}>Previous</Button>
            <Box sx={{ color: 'text.secondary', fontSize: '0.875rem' }}>Page {meta.page} of {pageCount}</Box>
            <Button variant="outline" disabled={!meta.hasMore} onClick={() => setPage((value) => value + 1)}>Next</Button>
          </Box>
        </CardContent>
      </Card>
    </Box>
  );
}
