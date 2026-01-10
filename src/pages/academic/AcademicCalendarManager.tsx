/**
 * Academic Calendar Manager
 * View and manage academic years and terms - PAGE #100! 🎉
 */

import CalendarMonthIcon from "@mui/icons-material/CalendarMonth";
import { ErrorState } from "@/components/shared/ErrorState";
import { EmptyState } from "@/components/shared/EmptyState";
import DateRangeIcon from "@mui/icons-material/DateRange";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import ScheduleIcon from "@mui/icons-material/Schedule";
import CircularProgress from "@mui/material/CircularProgress";
import { PageHeader } from "@/components/shared/PageHeader";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useAcademicYears, useTerms } from "@/hooks/useAcademicData";
import { format } from "date-fns";
import { useTranslation } from "react-i18next";

interface AcademicYear { id: string; name: string; start_date: string; end_date: string; is_current: boolean; }
interface Term { id: string; name: string; start_date: string; end_date: string; is_current: boolean; academic_year_id: string; }

export default function AcademicCalendarManager() {
  const { t } = useTranslation('pages');
  const { data: academicYears, isLoading: yearsLoading, error: yearsError } = useAcademicYears();
  const { data: terms, isLoading: termsLoading, error: termsError } = useTerms();

  const error = yearsError || termsError;

  const isLoading = yearsLoading || termsLoading;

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
  const typedYears = (academicYears || []) as AcademicYear[];
  const typedTerms = (terms || []) as Term[];
  const currentYear = typedYears.find(y => y.is_current);
  const currentTerm = typedTerms.find(t => t.is_current);

  return (
    <div className="space-y-6">
      <PageHeader title="Academic Calendar" description="View and manage academic years and terms 🎉 Page #100!" />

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
            <CardTitle className="text-sm font-medium">Current Year</CardTitle>
            <CheckCircleIcon className="h-4 w-4 text-purple-500" />
          </CardHeader>
          <CardContent><div className="text-xl font-bold text-purple-600 truncate">{currentYear?.name || "Not set"}</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Current Term</CardTitle>
            <ScheduleIcon className="h-4 w-4 text-orange-500" />
          </CardHeader>
          <CardContent><div className="text-xl font-bold text-orange-600 truncate">{currentTerm?.name || "Not set"}</div></CardContent>
        </Card>
      </div>

      <Tabs defaultValue="years" className="space-y-4">
        <TabsList><TabsTrigger value="years">Academic Years</TabsTrigger><TabsTrigger value="terms">Terms</TabsTrigger></TabsList>

        <TabsContent value="years">
          <Card>
            <CardHeader><CardTitle>Academic Years</CardTitle><CardDescription>{typedYears.length} years</CardDescription></CardHeader>
            <CardContent>
              {typedYears.length > 0 ? (
                <Table>
                  <TableHeader><TableRow><TableHead>Name</TableHead><TableHead>Start Date</TableHead><TableHead>End Date</TableHead><TableHead className="text-center">Status</TableHead></TableRow></TableHeader>
                  <TableBody>
                    {typedYears.map((year) => (
                      <TableRow key={year.id}>
                        <TableCell className="font-medium">{year.name}</TableCell>
                        <TableCell>{format(new Date(year.start_date), "MMM d, yyyy")}</TableCell>
                        <TableCell>{format(new Date(year.end_date), "MMM d, yyyy")}</TableCell>
                        <TableCell className="text-center">{year.is_current ? <Badge className="bg-green-100 text-green-800">Current</Badge> : <Badge variant="outline">Past</Badge>}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              ) : (
                <EmptyState
                  icon={CalendarMonthIcon}
                  title="No academic years"
                  description="No academic years have been configured yet."
                />
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="terms">
          <Card>
            <CardHeader><CardTitle>Terms</CardTitle><CardDescription>{typedTerms.length} terms</CardDescription></CardHeader>
            <CardContent>
              {typedTerms.length > 0 ? (
                <Table>
                  <TableHeader><TableRow><TableHead>Name</TableHead><TableHead>Start Date</TableHead><TableHead>End Date</TableHead><TableHead className="text-center">Status</TableHead></TableRow></TableHeader>
                  <TableBody>
                    {typedTerms.map((term) => (
                      <TableRow key={term.id}>
                        <TableCell className="font-medium">{term.name}</TableCell>
                        <TableCell>{format(new Date(term.start_date), "MMM d, yyyy")}</TableCell>
                        <TableCell>{format(new Date(term.end_date), "MMM d, yyyy")}</TableCell>
                        <TableCell className="text-center">{term.is_current ? <Badge className="bg-green-100 text-green-800">Current</Badge> : <Badge variant="outline">Past</Badge>}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              ) : (
                <EmptyState
                  title="No terms found"
                  description="No terms have been configured for this year."
                />
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
