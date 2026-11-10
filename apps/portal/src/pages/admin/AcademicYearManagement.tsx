/**
 * Academic Year Management
 * Configure academic years and terms
 */

import { useState } from "react";

import CalendarTodayIcon from "@mui/icons-material/CalendarToday";
import AddIcon from "@mui/icons-material/Add";
import SchoolIcon from "@mui/icons-material/School";
import CircularProgress from "@mui/material/CircularProgress";
import { PageHeader } from "@/components/shared/PageHeader";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import {
  useAcademicYears,
  useCreateAcademicYear,
  useTerms,
  type AcademicYear,
  type Term,
} from "@/hooks/useAcademicData";
import { EmptyState } from "@/components/shared/EmptyState";
import { ErrorState } from "@/components/shared/ErrorState";

import Box from "@mui/material/Box";
import { formatDbDate } from "@/lib/db-calendar-date";

type CreateAcademicYearInput = Parameters<ReturnType<typeof useCreateAcademicYear>["mutate"]>[0];

export default function AcademicYearManagement() {
  const [showCreateDialog, setShowCreateDialog] = useState(false);
  const [newYear, setNewYear] = useState<CreateAcademicYearInput>({
    name: "",
    start_date: "",
    end_date: "",
    is_current: false,
  });

  const { data: academicYears = [], isLoading: yearsLoading, error: yearsError, refetch: refetchYears } = useAcademicYears();
  const createMutation = useCreateAcademicYear();
  const { data: terms = [], isLoading: termsLoading, error: termsError, refetch: refetchTerms } = useTerms();

  const handleCreate = () => {
    createMutation.mutate(newYear, {
      onSuccess: () => {
        setShowCreateDialog(false);
        setNewYear({
          name: "",
          start_date: "",
          end_date: "",
          is_current: false,
        });
      },
    });
  };

  if (yearsLoading || termsLoading) {
    return (
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '400px' }}>
        <CircularProgress size={32} sx={{ color: 'primary.main' }} />
      </Box>
    );
  }

  const readError = yearsError ?? termsError;
  // INV-TRUTH-001: failed calendar reads cannot become zero years/terms or "Not Set" facts.
  if (readError) return <ErrorState error={readError} title="Academic calendar unavailable" retry={() => void Promise.all([refetchYears(), refetchTerms()])} />;

  const currentYear = academicYears.find((y: AcademicYear) => y.is_current);
  const currentTerm = terms.find((t: Term) => t.is_current);

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <PageHeader
          title="Academic Year Management"
          description="Configure academic years and terms"
        />
        <Button onClick={() => setShowCreateDialog(true)} aria-label="Add new academic year">
          <AddIcon sx={{ height: 16, width: 16, mr: 1 }} />
          Add Year
        </Button>
      </Box>

      {/* Stats */}
      <Box sx={{ gridTemplateColumns: { md: 'repeat(4, 1fr)' } ,  display: 'grid', gap: 2 }}>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Total Years</CardTitle>
            <CalendarTodayIcon sx={{ height: 16, width: 16, color: 'primary.main' }} />
          </CardHeader>
          <CardContent>
            <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{academicYears.length}</Box>
          </CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Current Year</CardTitle>
            <SchoolIcon sx={{ height: 16, width: 16, color: 'success.main' }} />
          </CardHeader>
          <CardContent>
            <Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'green.600' }}>
              {currentYear?.name || "Not Set"}
            </Box>
          </CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Total Terms</CardTitle>
            <CalendarTodayIcon sx={{ height: 16, width: 16, color: 'secondary.main' }} />
          </CardHeader>
          <CardContent>
            <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{terms.length}</Box>
          </CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Current Term</CardTitle>
            <CalendarTodayIcon sx={{ height: 16, width: 16, color: 'warning.main' }} />
          </CardHeader>
          <CardContent>
            <Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'orange.600' }}>
              {currentTerm?.name || "Not Set"}
            </Box>
          </CardContent>
        </Card>
      </Box>

      {/* Academic Years Table */}
      <Card>
        <CardHeader>
          <CardTitle>Academic Years</CardTitle>
          <CardDescription>{academicYears.length} years configured</CardDescription>
        </CardHeader>
        <CardContent>
          {academicYears.length > 0 ? (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Year Name</TableHead>
                  <TableHead>Start Date</TableHead>
                  <TableHead>End Date</TableHead>
                  <TableHead sx={{ textAlign: 'center' }}>Terms</TableHead>
                  <TableHead sx={{ textAlign: 'center' }}>Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {academicYears.map((year: AcademicYear) => (
                  <TableRow key={year.id}>
                    <TableCell sx={{ fontWeight: 500 }}>{year.name}</TableCell>
                    <TableCell>
                      {formatDbDate(year.start_date, "MMM d, yyyy")}
                    </TableCell>
                    <TableCell>
                      {formatDbDate(year.end_date, "MMM d, yyyy")}
                    </TableCell>
                    <TableCell sx={{ textAlign: 'center' }}>
                      {terms.filter((t: Term) => t.academic_year_id === year.id).length}
                    </TableCell>
                    <TableCell sx={{ textAlign: 'center' }}>
                      {year.is_current ? (
                        <Badge sx={{ bgcolor: 'success.light', color: 'success.main' }}>Current</Badge>
                      ) : (
                        <Badge variant="outline">Inactive</Badge>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          ) : (
            <EmptyState
              icon={CalendarTodayIcon}
              title="No academic years configured"
              description="Add an academic year to get started."
              actionLabel="Add Year"
              onAction={() => setShowCreateDialog(true)}
            />
          )}
        </CardContent>
      </Card>

      {/* Create Dialog */}
      <Dialog open={showCreateDialog} onOpenChange={setShowCreateDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Add Academic Year</DialogTitle>
          </DialogHeader>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Label htmlFor="name">Year Name</Label>
              <Input
                id="name"
                value={newYear.name}
                onChange={(e) => setNewYear({ ...newYear, name: e.target.value })}
                placeholder="e.g., 2024-2025"
              />
            </Box>
            <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 2 }}>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                <Label htmlFor="start_date">Start Date</Label>
                <Input
                  id="start_date"
                  type="date"
                  value={newYear.start_date}
                  onChange={(e) => setNewYear({ ...newYear, start_date: e.target.value })}
                />
              </Box>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                <Label htmlFor="end_date">End Date</Label>
                <Input
                  id="end_date"
                  type="date"
                  value={newYear.end_date}
                  onChange={(e) => setNewYear({ ...newYear, end_date: e.target.value })}
                />
              </Box>
            </Box>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
              <Checkbox
                id="is_current"
                checked={newYear.is_current}
                onCheckedChange={(checked) =>
                  setNewYear({ ...newYear, is_current: checked as boolean })
                }
              />
              <Label htmlFor="is_current">Set as current academic year</Label>
            </Box>
          </Box>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowCreateDialog(false)} aria-label="Cancel addition">
              Cancel
            </Button>
            <Button
              onClick={handleCreate}
              disabled={
                !newYear.name || !newYear.start_date || !newYear.end_date || createMutation.isPending
              }
              aria-label="Confirm add year"
            >
              {createMutation.isPending ? "Adding..." : "Add Year"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Box>
  );
}
