/**
 * Academic Data Manager
 * View and manage academic years, terms, programs, and courses
 */

import CalendarMonthIcon from "@mui/icons-material/CalendarMonth";
import { ErrorState } from "@/components/shared/ErrorState";
import DateRangeIcon from "@mui/icons-material/DateRange";
import SchoolIcon from "@mui/icons-material/School";
import BookIcon from "@mui/icons-material/Book";
import CircularProgress from "@mui/material/CircularProgress";
import { PageHeader } from "@/components/shared/PageHeader";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useAcademicYears, useTerms, usePrograms, useCourses } from "@/hooks/useAcademicData";
import { format } from "date-fns";
import { useTranslation } from "react-i18next";

interface Year { id: string; name: string; start_date?: string; end_date?: string; is_current?: boolean; }
interface Term { id: string; name: string; start_date?: string; end_date?: string; is_current?: boolean; }
interface Program { id: string; name: string; code?: string; duration?: string; }
interface Course { id: string; name: string; code?: string; credits?: number; }

export default function AcademicDataManager() {
  const { t } = useTranslation('pages');
  const { data: years, isLoading: yearsLoading, error: yearsError } = useAcademicYears();
  const { data: terms, isLoading: termsLoading, error: termsError } = useTerms();
  const { data: programs, isLoading: programsLoading, error: programsError } = usePrograms();
  const { data: courses, isLoading: coursesLoading, error: coursesError } = useCourses();

  const isLoading = yearsLoading || termsLoading || programsLoading || coursesLoading;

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
  const typedYears = (years || []) as Year[];
  const typedTerms = (terms || []) as Term[];
  const typedPrograms = (programs || []) as Program[];
  const typedCourses = (courses || []) as Course[];

  return (
    <div className="space-y-6">
      <PageHeader title="Academic Data Manager" description="View and manage academic years, terms, programs, and courses" />

      <div className="grid gap-4 md:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Academic Years</CardTitle>
            <CalendarMonthIcon className="h-4 w-4 text-blue-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold">{typedYears.length}</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Terms</CardTitle>
            <DateRangeIcon className="h-4 w-4 text-green-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold text-green-600">{typedTerms.length}</div></CardContent>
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
            <CardTitle className="text-sm font-medium">Courses</CardTitle>
            <BookIcon className="h-4 w-4 text-orange-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold text-orange-600">{typedCourses.length}</div></CardContent>
        </Card>
      </div>

      <Tabs defaultValue="years" className="space-y-4">
        <TabsList><TabsTrigger value="years">Years</TabsTrigger><TabsTrigger value="terms">Terms</TabsTrigger><TabsTrigger value="programs">Programs</TabsTrigger><TabsTrigger value="courses">Courses</TabsTrigger></TabsList>

        <TabsContent value="years">
          <Card>
            <CardHeader><CardTitle>Academic Years</CardTitle><CardDescription>{typedYears.length} years</CardDescription></CardHeader>
            <CardContent>
              {typedYears.length > 0 ? (
                <Table>
                  <TableHeader><TableRow><TableHead>Name</TableHead><TableHead>Start</TableHead><TableHead>End</TableHead><TableHead className="text-center">Status</TableHead></TableRow></TableHeader>
                  <TableBody>
                    {typedYears.map((y) => (
                      <TableRow key={y.id}>
                        <TableCell className="font-medium">{y.name}</TableCell>
                        <TableCell>{y.start_date ? format(new Date(y.start_date), "MMM d, yyyy") : "-"}</TableCell>
                        <TableCell>{y.end_date ? format(new Date(y.end_date), "MMM d, yyyy") : "-"}</TableCell>
                        <TableCell className="text-center">{y.is_current ? <Badge className="bg-green-100 text-green-800">Current</Badge> : <Badge variant="outline">Past</Badge>}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              ) : (<div className="text-center py-8 text-muted-foreground">No years</div>)}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="terms">
          <Card>
            <CardHeader><CardTitle>Terms</CardTitle><CardDescription>{typedTerms.length} terms</CardDescription></CardHeader>
            <CardContent>
              {typedTerms.length > 0 ? (
                <Table>
                  <TableHeader><TableRow><TableHead>Name</TableHead><TableHead>Start</TableHead><TableHead>End</TableHead><TableHead className="text-center">Status</TableHead></TableRow></TableHeader>
                  <TableBody>
                    {typedTerms.map((t) => (
                      <TableRow key={t.id}>
                        <TableCell className="font-medium">{t.name}</TableCell>
                        <TableCell>{t.start_date ? format(new Date(t.start_date), "MMM d, yyyy") : "-"}</TableCell>
                        <TableCell>{t.end_date ? format(new Date(t.end_date), "MMM d, yyyy") : "-"}</TableCell>
                        <TableCell className="text-center">{t.is_current ? <Badge className="bg-green-100 text-green-800">Current</Badge> : <Badge variant="outline">Past</Badge>}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              ) : (<div className="text-center py-8 text-muted-foreground">No terms</div>)}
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
                        <TableCell className="font-medium">{p.name}</TableCell>
                        <TableCell><Badge variant="outline">{p.code || "-"}</Badge></TableCell>
                        <TableCell>{p.duration || "-"}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              ) : (<div className="text-center py-8 text-muted-foreground">No programs</div>)}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="courses">
          <Card>
            <CardHeader><CardTitle>Courses</CardTitle><CardDescription>{typedCourses.length} courses</CardDescription></CardHeader>
            <CardContent>
              {typedCourses.length > 0 ? (
                <Table>
                  <TableHeader><TableRow><TableHead>Name</TableHead><TableHead>Code</TableHead><TableHead className="text-center">Credits</TableHead></TableRow></TableHeader>
                  <TableBody>
                    {typedCourses.slice(0, 20).map((c) => (
                      <TableRow key={c.id}>
                        <TableCell className="font-medium">{c.name}</TableCell>
                        <TableCell><Badge variant="outline">{c.code || "-"}</Badge></TableCell>
                        <TableCell className="text-center">{c.credits || "-"}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              ) : (<div className="text-center py-8 text-muted-foreground">No courses</div>)}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
