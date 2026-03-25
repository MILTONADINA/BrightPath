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
import Box from "@mui/material/Box";

interface AcademicYear { id: string; name: string; start_date: string; end_date: string; is_current: boolean; }
interface Term { id: string; name: string; start_date: string; end_date: string; is_current: boolean; academic_year_id: string; }

export default function AcademicCalendarManager() {
  const { t } = useTranslation('pages');
  const { data: academicYears, isLoading: yearsLoading, error: yearsError } = useAcademicYears();
  const { data: terms, isLoading: termsLoading, error: termsError } = useTerms();

  const error = yearsError || termsError;

  const isLoading = yearsLoading || termsLoading;

  if (isLoading) {
    return <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '400px' }}><CircularProgress sx={{ height: 32, width: 32, animation: 'spin 1s linear infinite', color: 'primary.main' }} /></Box>;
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
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <PageHeader title="Academic Calendar" description="View and manage academic years and terms 🎉 Page #100!" />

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
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Current Year</CardTitle>
            <CheckCircleIcon sx={{ height: 16, width: 16, color: 'secondary.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.25rem', fontWeight: 700, color: 'purple.600', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{currentYear?.name || "Not set"}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Current Term</CardTitle>
            <ScheduleIcon sx={{ height: 16, width: 16, color: 'warning.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.25rem', fontWeight: 700, color: 'orange.600', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{currentTerm?.name || "Not set"}</Box></CardContent>
        </Card>
      </Box>

      <Tabs defaultValue="years" sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
        <TabsList><TabsTrigger value="years">Academic Years</TabsTrigger><TabsTrigger value="terms">Terms</TabsTrigger></TabsList>

        <TabsContent value="years">
          <Card>
            <CardHeader><CardTitle>Academic Years</CardTitle><CardDescription>{typedYears.length} years</CardDescription></CardHeader>
            <CardContent>
              {typedYears.length > 0 ? (
                <Table>
                  <TableHeader><TableRow><TableHead>Name</TableHead><TableHead>Start Date</TableHead><TableHead>End Date</TableHead><TableHead sx={{ textAlign: 'center' }}>Status</TableHead></TableRow></TableHeader>
                  <TableBody>
                    {typedYears.map((year) => (
                      <TableRow key={year.id}>
                        <TableCell sx={{ fontWeight: 500 }}>{year.name}</TableCell>
                        <TableCell>{format(new Date(year.start_date), "MMM d, yyyy")}</TableCell>
                        <TableCell>{format(new Date(year.end_date), "MMM d, yyyy")}</TableCell>
                        <TableCell sx={{ textAlign: 'center' }}>{year.is_current ? <Badge sx={{ bgcolor: 'success.light', color: 'success.main' }}>Current</Badge> : <Badge variant="outline">Past</Badge>}</TableCell>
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
                  <TableHeader><TableRow><TableHead>Name</TableHead><TableHead>Start Date</TableHead><TableHead>End Date</TableHead><TableHead sx={{ textAlign: 'center' }}>Status</TableHead></TableRow></TableHeader>
                  <TableBody>
                    {typedTerms.map((term) => (
                      <TableRow key={term.id}>
                        <TableCell sx={{ fontWeight: 500 }}>{term.name}</TableCell>
                        <TableCell>{format(new Date(term.start_date), "MMM d, yyyy")}</TableCell>
                        <TableCell>{format(new Date(term.end_date), "MMM d, yyyy")}</TableCell>
                        <TableCell sx={{ textAlign: 'center' }}>{term.is_current ? <Badge sx={{ bgcolor: 'success.light', color: 'success.main' }}>Current</Badge> : <Badge variant="outline">Past</Badge>}</TableCell>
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
    </Box>
  );
}
