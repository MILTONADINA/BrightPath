/**
 * Academic Data Manager
 * View and manage academic years, terms, programs, and courses
 */

import CalendarMonthIcon from "@mui/icons-material/CalendarMonth";
import { useDeferredValue, useEffect, useState } from "react";
import { ErrorState } from "@/components/shared/ErrorState";
import DateRangeIcon from "@mui/icons-material/DateRange";
import SchoolIcon from "@mui/icons-material/School";
import BookIcon from "@mui/icons-material/Book";
import CircularProgress from "@mui/material/CircularProgress";
import TextField from "@mui/material/TextField";
import { PageHeader } from "@/components/shared/PageHeader";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useAcademicYears, useTerms, usePrograms, useCourseCount, useCoursePage } from "@/hooks/useAcademicData";

import Box from "@mui/material/Box";
import { formatDbDate } from "@/lib/db-calendar-date";

interface Year { id: string; name: string; start_date?: string; end_date?: string; is_current?: boolean; }
interface Term { id: string; name: string; start_date?: string; end_date?: string; is_current?: boolean; }
interface Program { id: string; name: string; code?: string; duration_years?: number | string | null; }
interface Course { id: string; course_name: string; course_code?: string; credit_hours?: number; }

const formatProgramDuration = (duration: Program["duration_years"]): string => {
  if (duration === null || duration === undefined || duration === "") return "-";
  const years = Number(duration);
  if (!Number.isFinite(years)) return "-";
  return `${years.toLocaleString("en", { maximumFractionDigits: 1 })} ${years === 1 ? "year" : "years"}`;
};

export default function AcademicDataManager() {
  const [coursePage, setCoursePage] = useState(1);
  const [courseSearch, setCourseSearch] = useState("");
  const deferredCourseSearch = useDeferredValue(courseSearch.trim());
  const { data: years, isLoading: yearsLoading, error: yearsError, refetch: refetchYears } = useAcademicYears();
  const { data: terms, isLoading: termsLoading, error: termsError, refetch: refetchTerms } = useTerms();
  const { data: programs, isLoading: programsLoading, error: programsError, refetch: refetchPrograms } = usePrograms();
  const { data: coursesPage, isLoading: coursesLoading, error: coursesError, refetch: refetchCourses } = useCoursePage({ page: coursePage, limit: 20, search: deferredCourseSearch || undefined });
  const { data: courseCount, isLoading: courseCountLoading, error: courseCountError, refetch: refetchCourseCount } = useCourseCount();

  useEffect(() => setCoursePage(1), [deferredCourseSearch]);

  const isLoading = yearsLoading || termsLoading || programsLoading || coursesLoading || courseCountLoading;

  if (isLoading) {
    return <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '400px' }}><CircularProgress size={32} sx={{ color: 'primary.main' }} /></Box>;
  }


  const error = yearsError || termsError || programsError || coursesError || courseCountError;
  // INV-TRUTH-001: failed academic reads are unavailable, not empty years/terms/programs.
  if (error) {
    return (
      <ErrorState
        error={error}
        title="Failed to load"
        message="Please try again or contact support."
        retry={() => { void Promise.all([refetchYears(), refetchTerms(), refetchPrograms(), refetchCourses(), refetchCourseCount()]); }}
      />
    );
  }
  const typedYears = (years || []) as Year[];
  const typedTerms = (terms || []) as Term[];
  const typedPrograms = (programs || []) as Program[];
  const typedCourses = (coursesPage?.data || []) as Course[];
  const courseMeta = coursesPage?.meta ?? { total: 0, page: 1, limit: 20, hasMore: false };
  const coursePageCount = Math.max(1, Math.ceil(courseMeta.total / courseMeta.limit));

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <PageHeader title="Academic Data Manager" description="View and manage academic years, terms, programs, and courses" />

      <Box sx={{ gridTemplateColumns: { md: 'repeat(4, 1fr)' } ,  display: 'grid', gap: 2 }}>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Academic Years</CardTitle>
            <CalendarMonthIcon sx={{ height: 16, width: 16, color: 'primary.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{typedYears.length}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Terms</CardTitle>
            <DateRangeIcon sx={{ height: 16, width: 16, color: 'success.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'green.600' }}>{typedTerms.length}</Box></CardContent>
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
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Courses</CardTitle>
            <BookIcon sx={{ height: 16, width: 16, color: 'warning.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'orange.600' }}>{courseCount ?? 0}</Box></CardContent>
        </Card>
      </Box>

      <Tabs defaultValue="years" sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
        <TabsList><TabsTrigger value="years">Years</TabsTrigger><TabsTrigger value="terms">Terms</TabsTrigger><TabsTrigger value="programs">Programs</TabsTrigger><TabsTrigger value="courses">Courses</TabsTrigger></TabsList>

        <TabsContent value="years">
          <Card>
            <CardHeader><CardTitle>Academic Years</CardTitle><CardDescription>{typedYears.length} years</CardDescription></CardHeader>
            <CardContent>
              {typedYears.length > 0 ? (
                <Table>
                  <TableHeader><TableRow><TableHead>Name</TableHead><TableHead>Start</TableHead><TableHead>End</TableHead><TableHead sx={{ textAlign: 'center' }}>Status</TableHead></TableRow></TableHeader>
                  <TableBody>
                    {typedYears.map((y) => (
                      <TableRow key={y.id}>
                        <TableCell sx={{ fontWeight: 500 }}>{y.name}</TableCell>
                        <TableCell>{y.start_date ? formatDbDate(y.start_date, "MMM d, yyyy") : "-"}</TableCell>
                        <TableCell>{y.end_date ? formatDbDate(y.end_date, "MMM d, yyyy") : "-"}</TableCell>
                        <TableCell sx={{ textAlign: 'center' }}>{y.is_current ? <Badge sx={{ bgcolor: 'success.light', color: 'success.main' }}>Current</Badge> : <Badge variant="outline">Past</Badge>}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              ) : (<Box sx={{ textAlign: 'center', py: 4, color: 'text.secondary' }}>No years</Box>)}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="terms">
          <Card>
            <CardHeader><CardTitle>Terms</CardTitle><CardDescription>{typedTerms.length} terms</CardDescription></CardHeader>
            <CardContent>
              {typedTerms.length > 0 ? (
                <Table>
                  <TableHeader><TableRow><TableHead>Name</TableHead><TableHead>Start</TableHead><TableHead>End</TableHead><TableHead sx={{ textAlign: 'center' }}>Status</TableHead></TableRow></TableHeader>
                  <TableBody>
                    {typedTerms.map((t) => (
                      <TableRow key={t.id}>
                        <TableCell sx={{ fontWeight: 500 }}>{t.name}</TableCell>
                        <TableCell>{t.start_date ? formatDbDate(t.start_date, "MMM d, yyyy") : "-"}</TableCell>
                        <TableCell>{t.end_date ? formatDbDate(t.end_date, "MMM d, yyyy") : "-"}</TableCell>
                        <TableCell sx={{ textAlign: 'center' }}>{t.is_current ? <Badge sx={{ bgcolor: 'success.light', color: 'success.main' }}>Current</Badge> : <Badge variant="outline">Past</Badge>}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              ) : (<Box sx={{ textAlign: 'center', py: 4, color: 'text.secondary' }}>No terms</Box>)}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="programs">
          <Card>
            <CardHeader><CardTitle>Programs</CardTitle><CardDescription>{typedPrograms.length} programs</CardDescription></CardHeader>
            <CardContent>
              {typedPrograms.length > 0 ? (
                <Table>
                  <TableHeader><TableRow><TableHead>Name</TableHead><TableHead>Code</TableHead><TableHead>Duration</TableHead></TableRow></TableHeader>
                  <TableBody>
                    {typedPrograms.map((p) => (
                      <TableRow key={p.id}>
                        <TableCell sx={{ fontWeight: 500 }}>{p.name}</TableCell>
                        <TableCell><Badge variant="outline">{p.code || "-"}</Badge></TableCell>
                        <TableCell>{formatProgramDuration(p.duration_years)}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              ) : (<Box sx={{ textAlign: 'center', py: 4, color: 'text.secondary' }}>No programs</Box>)}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="courses">
          <Card>
            <CardHeader>
              <CardTitle>Courses</CardTitle>
              <CardDescription>{courseMeta.total} matching courses</CardDescription>
              <TextField
                label="Search course code or name"
                value={courseSearch}
                onChange={(event) => setCourseSearch(event.target.value)}
                size="small"
                sx={{ maxWidth: 360, mt: 1 }}
              />
            </CardHeader>
            <CardContent>
              {typedCourses.length > 0 ? (
                <Table>
                  <TableHeader><TableRow><TableHead>Name</TableHead><TableHead>Code</TableHead><TableHead sx={{ textAlign: 'center' }}>Credits</TableHead></TableRow></TableHeader>
                  <TableBody>
                    {typedCourses.map((c) => (
                      <TableRow key={c.id}>
                        <TableCell sx={{ fontWeight: 500 }}>{c.course_name}</TableCell>
                        <TableCell><Badge variant="outline">{c.course_code || "-"}</Badge></TableCell>
                        <TableCell sx={{ textAlign: 'center' }}>{c.credit_hours || "-"}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              ) : (<Box sx={{ textAlign: 'center', py: 4, color: 'text.secondary' }}>No courses</Box>)}
              <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mt: 2 }}>
                <Button variant="outline" disabled={coursePage <= 1} onClick={() => setCoursePage((value) => Math.max(1, value - 1))}>Previous</Button>
                <Box sx={{ color: 'text.secondary', fontSize: '0.875rem' }}>Page {courseMeta.page} of {coursePageCount}</Box>
                <Button variant="outline" disabled={!courseMeta.hasMore} onClick={() => setCoursePage((value) => value + 1)}>Next</Button>
              </Box>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </Box>
  );
}
