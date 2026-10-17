/**
 * Programs Management Page
 * Manage academic programs (degrees, diplomas, certificates) for tertiary education
 */

import { useState } from "react";
import AddIcon from "@mui/icons-material/Add";
import SchoolIcon from "@mui/icons-material/School";
import SearchIcon from "@mui/icons-material/Search";
import FilterListIcon from "@mui/icons-material/FilterList";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { PageHeader } from "@/components/shared/PageHeader";
import { ErrorState } from "@/components/shared/ErrorState";
import { useAuth } from "@/contexts/AuthContext";
import {
  useProgramsWithDetails,
  useProgramEnrollmentCounts,
  useSaveProgram,
  useDeleteProgram,
  type ProgramDetail,
  type ProgramFormData,
} from "@/hooks/useProgramsManagement";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import Box from "@mui/material/Box";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { ProgramDialog } from "@/components/admin/ProgramDialog";
import { programTypes } from "@/components/admin/ProgramDialog.constants";
import { ProgramsStatsCards } from "./ProgramsStatsCards";
import { ProgramsTable } from "./ProgramsTable";

const ProgramsManagement = () => {
  useAuth();
  const [searchQuery, setSearchQuery] = useState("");
  const [typeFilter, setTypeFilter] = useState<string>("all");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [selectedProgram, setSelectedProgram] = useState<ProgramDetail | null>(null);
  const [formData, setFormData] = useState<ProgramFormData>({
    program_code: "",
    program_name: "",
    program_type: "",
    faculty: "",
    department: "",
    duration_years: "",
    credit_hours_required: "",
    description: "",
    is_active: true,
  });

  const { data: programs, isLoading, error: programsError, refetch: refetchPrograms } = useProgramsWithDetails();
  const { data: enrollmentCounts, isLoading: countsLoading, error: countsError, refetch: refetchCounts } = useProgramEnrollmentCounts();
  const saveMutation = useSaveProgram(!!selectedProgram);
  const deleteMutation = useDeleteProgram();

  const resetForm = () => {
    setFormData({
      program_code: "",
      program_name: "",
      program_type: "",
      faculty: "",
      department: "",
      duration_years: "",
      credit_hours_required: "",
      description: "",
      is_active: true,
    });
    setSelectedProgram(null);
  };

  const openEditDialog = (program: ProgramDetail) => {
    setSelectedProgram(program);
    setFormData({
      program_code: program.program_code,
      program_name: program.program_name,
      program_type: program.program_type,
      faculty: program.faculty || "",
      department: program.department || "",
      duration_years: program.duration_years.toString(),
      credit_hours_required: program.credit_hours_required?.toString() || "",
      description: program.description || "",
      is_active: program.is_active,
    });
    setDialogOpen(true);
  };

  const filteredPrograms = programs?.filter((program) => {
    if (searchQuery) {
      const query = searchQuery.toLowerCase();
      if (
        !program.program_name.toLowerCase().includes(query) &&
        !program.program_code.toLowerCase().includes(query)
      ) {
        return false;
      }
    }
    if (typeFilter !== "all" && program.program_type !== typeFilter) {
      return false;
    }
    return true;
  });

  if (isLoading || countsLoading) {
    return (
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
        <Skeleton sx={{ height: 40, width: 256 }} />
        <Skeleton sx={{ height: 384 }} />
      </Box>
    );
  }

  // INV-TRUTH-001: failed program or enrollment-count reads must not become
  // zero program KPIs, an empty table, or a zero-enrollment claim.
  const readError = programsError ?? countsError;
  if (readError) return <ErrorState error={readError} retry={() => { void Promise.all([refetchPrograms(), refetchCounts()]); }} />;

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <PageHeader title="Academic Programs" description="Manage degree and diploma programs" />
        <Button onClick={() => { resetForm(); setDialogOpen(true); }}>
          <AddIcon sx={{ mr: 1, height: 16, width: 16 }} />
          Add Program
        </Button>
      </Box>

      {/* Stats */}
      <ProgramsStatsCards
        totalPrograms={programs?.length || 0}
        activePrograms={programs?.filter((p) => p.is_active).length || 0}
        totalEnrollments={Object.values(enrollmentCounts || {}).reduce((a, b) => a + b, 0)}
        programTypes={new Set(programs?.map((p) => p.program_type)).size || 0}
      />

      {/* Search and Filter */}
      <Card>
        <CardContent sx={{ pt: 3 }}>
          <Box sx={{ display: 'flex', flexDirection: { xs: 'column', md: 'row' }, gap: 2 }}>
            <Box sx={{ position: 'relative', flex: 1 }}>
              <SearchIcon sx={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', height: 16, width: 16, color: 'text.secondary' }} />
              <Input placeholder="Search programs..." value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} sx={{ pl: 5 }} />
            </Box>
            <Select value={typeFilter} onValueChange={setTypeFilter}>
              <SelectTrigger sx={{ width: { md: '200px' } }}>
                <FilterListIcon sx={{ mr: 1, height: 16, width: 16 }} />
                <SelectValue placeholder="All Types" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Types</SelectItem>
                {programTypes.map((type) => (
                  <SelectItem key={type.value} value={type.value}>{type.label}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Box>
        </CardContent>
      </Card>

      {/* Programs Table */}
      <Card>
        <CardHeader>
          <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <SchoolIcon sx={{ height: 20, width: 20 }} />
            Programs
          </CardTitle>
          <CardDescription>{filteredPrograms?.length || 0} program(s) found</CardDescription>
        </CardHeader>
        <CardContent>
          <ProgramsTable
            programs={filteredPrograms || []}
            enrollmentCounts={enrollmentCounts}
            onEdit={openEditDialog}
            onDelete={(program) => { setSelectedProgram(program); setDeleteDialogOpen(true); }}
            onCreate={() => { resetForm(); setDialogOpen(true); }}
          />
        </CardContent>
      </Card>

      <ProgramDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        formData={formData}
        onFormDataChange={setFormData}
        onSubmit={() => saveMutation.mutate({ data: formData, existingId: selectedProgram?.id })}
        isPending={saveMutation.isPending}
        isEditing={!!selectedProgram}
      />

      {/* Delete Confirmation */}
      <AlertDialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Program</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to delete "{selectedProgram?.program_name}"?
              This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              sx={{ bgcolor: 'error.main', color: 'error.contrastText', '&:hover': { bgcolor: 'error.dark' } }}
              onClick={() => selectedProgram && deleteMutation.mutate(selectedProgram.id)}
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Box>
  );
};

export default ProgramsManagement;
