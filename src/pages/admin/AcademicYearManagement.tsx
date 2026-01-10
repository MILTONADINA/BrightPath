/**
 * Academic Year Management
 * Configure academic years and terms
 */

import { useState } from "react";
import { ErrorState } from "@/components/shared/ErrorState";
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
  type CreateAcademicYearInput,
} from "@/hooks/useAcademicData";
import { format } from "date-fns";
import { EmptyState } from "@/components/shared/EmptyState";
import { useTranslation } from "react-i18next";

export default function AcademicYearManagement() {
  const { t } = useTranslation('pages');
  const [showCreateDialog, setShowCreateDialog] = useState(false);
  const [newYear, setNewYear] = useState<CreateAcademicYearInput>({
    name: "",
    start_date: "",
    end_date: "",
    is_current: false,
  });

  const { data: academicYears = [], isLoading: yearsLoading } = useAcademicYears();
  const createMutation = useCreateAcademicYear();
  const { data: terms = [], isLoading: termsLoading } = useTerms();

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
      <div className="flex items-center justify-center min-h-[400px]">
        <CircularProgress className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  const currentYear = academicYears.find((y: AcademicYear) => y.is_current);
  const currentTerm = terms.find((t: Term) => t.is_current);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <PageHeader
          title="Academic Year Management"
          description="Configure academic years and terms"
        />
        <Button onClick={() => setShowCreateDialog(true)} aria-label="Add new academic year">
          <AddIcon className="h-4 w-4 mr-2" />
          Add Year
        </Button>
      </div>

      {/* Stats */}
      <div className="grid gap-4 md:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Years</CardTitle>
            <CalendarTodayIcon className="h-4 w-4 text-blue-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{academicYears.length}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Current Year</CardTitle>
            <SchoolIcon className="h-4 w-4 text-green-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-green-600">
              {currentYear?.name || "Not Set"}
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Terms</CardTitle>
            <CalendarTodayIcon className="h-4 w-4 text-purple-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{terms.length}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Current Term</CardTitle>
            <CalendarTodayIcon className="h-4 w-4 text-orange-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-orange-600">
              {currentTerm?.name || "Not Set"}
            </div>
          </CardContent>
        </Card>
      </div>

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
                  <TableHead className="text-center">Terms</TableHead>
                  <TableHead className="text-center">Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {academicYears.map((year: AcademicYear) => (
                  <TableRow key={year.id}>
                    <TableCell className="font-medium">{year.name}</TableCell>
                    <TableCell>
                      {format(new Date(year.start_date), "MMM d, yyyy")}
                    </TableCell>
                    <TableCell>
                      {format(new Date(year.end_date), "MMM d, yyyy")}
                    </TableCell>
                    <TableCell className="text-center">
                      {terms.filter((t: Term) => t.academic_year_id === year.id).length}
                    </TableCell>
                    <TableCell className="text-center">
                      {year.is_current ? (
                        <Badge className="bg-green-100 text-green-800">Current</Badge>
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
          <div className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="name">Year Name</Label>
              <Input
                id="name"
                value={newYear.name}
                onChange={(e) => setNewYear({ ...newYear, name: e.target.value })}
                placeholder="e.g., 2024-2025"
              />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="start_date">Start Date</Label>
                <Input
                  id="start_date"
                  type="date"
                  value={newYear.start_date}
                  onChange={(e) => setNewYear({ ...newYear, start_date: e.target.value })}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="end_date">End Date</Label>
                <Input
                  id="end_date"
                  type="date"
                  value={newYear.end_date}
                  onChange={(e) => setNewYear({ ...newYear, end_date: e.target.value })}
                />
              </div>
            </div>
            <div className="flex items-center space-x-2">
              <Checkbox
                id="is_current"
                checked={newYear.is_current}
                onCheckedChange={(checked) =>
                  setNewYear({ ...newYear, is_current: checked as boolean })
                }
              />
              <Label htmlFor="is_current">Set as current academic year</Label>
            </div>
          </div>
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
    </div>
  );
}
