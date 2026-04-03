/**
 * Programs Management Page
 * Manage academic programs (degrees, diplomas, certificates) for tertiary education
 */

import { useState } from "react";
import AddIcon from "@mui/icons-material/Add";
import SchoolIcon from "@mui/icons-material/School";
import EditIcon from "@mui/icons-material/Edit";
import DeleteIcon from "@mui/icons-material/Delete";
import PeopleIcon from "@mui/icons-material/People";
import SearchIcon from "@mui/icons-material/Search";
import FilterListIcon from "@mui/icons-material/FilterList";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { PageHeader } from "@/components/shared/PageHeader";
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
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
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
import { ProgramDialog, programTypes } from "@/components/admin/ProgramDialog";

interface Program {
  id: string;
  program_code: string;
  program_name: string;
  program_type: string;
  faculty: string | null;
  department: string | null;
  duration_years: number;
  credit_hours_required: number | null;
  description: string | null;
  is_active: boolean;
  created_at: string;
  enrollment_count?: number;
}

const ProgramsManagement = () => {
  useAuth();
  const [searchQuery, setSearchQuery] = useState("");
  const [typeFilter, setTypeFilter] = useState<string>("all");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [selectedProgram, setSelectedProgram] = useState<ProgramDetail | null>(null);
  const [formData, setFormData] = useState<ProgramFormData>({
    name: "",
    code: "",
    type: "",
    faculty: "",
    department: "",
    durationYears: "",
    creditHoursRequired: "",
    description: "",
    isActive: true,
  });

  const { data: programs, isLoading } = useProgramsWithDetails();
  const { data: enrollmentCounts } = useProgramEnrollmentCounts();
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

  const openEditDialog = (program: Program) => {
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

  const getTypeBadgeVariant = (type: string) => {
    switch (type) {
      case "doctorate":
      case "masters":
        return "default";
      case "bachelors":
        return "secondary";
      default:
        return "outline";
    }
  };

  if (isLoading) {
    return (
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
        <Skeleton sx={{ height: 40, width: 256 }} />
        <Skeleton sx={{ height: 384 }} />
      </Box>
    );
  }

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
      <Box sx={{ gridTemplateColumns: { md: 'repeat(4, 1fr)' }, display: 'grid', gap: 2, gridTemplateColumns: 'repeat(2, minmax(0, 1fr))' }}>
        <Card>
          <CardHeader sx={{ pb: 1 }}><CardDescription>Total Programs</CardDescription></CardHeader>
          <CardContent>
            <Box component="p" sx={{ fontSize: '1.875rem', fontWeight: 700 }}>{programs?.length || 0}</Box>
          </CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ pb: 1 }}><CardDescription>Active Programs</CardDescription></CardHeader>
          <CardContent>
            <Box component="p" sx={{ fontSize: '1.875rem', fontWeight: 700, color: 'success.main' }}>
              {programs?.filter((p) => p.is_active).length || 0}
            </Box>
          </CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ pb: 1 }}><CardDescription>Total Enrollments</CardDescription></CardHeader>
          <CardContent>
            <Box component="p" sx={{ fontSize: '1.875rem', fontWeight: 700, color: 'primary.main' }}>
              {Object.values(enrollmentCounts || {}).reduce((a, b) => a + b, 0)}
            </Box>
          </CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ pb: 1 }}><CardDescription>Program Types</CardDescription></CardHeader>
          <CardContent>
            <Box component="p" sx={{ fontSize: '1.875rem', fontWeight: 700 }}>
              {new Set(programs?.map((p) => p.program_type)).size || 0}
            </Box>
          </CardContent>
        </Card>
      </Box>

      {/* Search and Filter */}
      <Card>
        <CardContent sx={{ pt: 3 }}>
          <Box sx={{ flexDirection: { md: 'row' }, display: 'flex', flexDirection: 'column', gap: 2 }}>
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
          {filteredPrograms && filteredPrograms.length > 0 ? (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Code</TableHead>
                  <TableHead>Name</TableHead>
                  <TableHead>Type</TableHead>
                  <TableHead>Duration</TableHead>
                  <TableHead>Enrollments</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead sx={{ textAlign: 'right' }}>Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredPrograms.map((program) => (
                  <TableRow key={program.id}>
                    <TableCell sx={{ fontWeight: 500 }}>{program.program_code}</TableCell>
                    <TableCell>
                      <div>
                        <p>{program.program_name}</p>
                        {program.faculty && (
                          <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>{program.faculty}</Box>
                        )}
                      </div>
                    </TableCell>
                    <TableCell>
                      <Badge variant={getTypeBadgeVariant(program.program_type)}>
                        {programTypes.find((t) => t.value === program.program_type)?.label || program.program_type}
                      </Badge>
                    </TableCell>
                    <TableCell>{program.duration_years} years</TableCell>
                    <TableCell>
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                        <PeopleIcon sx={{ height: 16, width: 16, color: 'text.secondary' }} />
                        {enrollmentCounts?.[program.id] || 0}
                      </Box>
                    </TableCell>
                    <TableCell>
                      <Badge variant={program.is_active ? "default" : "secondary"}>
                        {program.is_active ? "Active" : "Inactive"}
                      </Badge>
                    </TableCell>
                    <TableCell sx={{ textAlign: 'right' }}>
                      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: 1 }}>
                        <Button size="sm" variant="ghost" onClick={() => openEditDialog(program)}>
                          <EditIcon sx={{ height: 16, width: 16 }} />
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          sx={{ color: 'error.main', '&:hover': { color: 'error.dark' } }}
                          onClick={() => { setSelectedProgram(program); setDeleteDialogOpen(true); }}
                        >
                          <DeleteIcon sx={{ height: 16, width: 16 }} />
                        </Button>
                      </Box>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          ) : (
            <Box sx={{ textAlign: 'center', py: 6, color: 'text.secondary' }}>
              <SchoolIcon sx={{ height: 48, width: 48, mx: 'auto', mb: 2, opacity: 0.5 }} />
              <p>No programs found</p>
              <Button variant="outline" sx={{ mt: 2 }} onClick={() => { resetForm(); setDialogOpen(true); }}>
                <AddIcon sx={{ mr: 1, height: 16, width: 16 }} />
                Create Your First Program
              </Button>
            </Box>
          )}
        </CardContent>
      </Card>

      <ProgramDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        formData={formData}
        onFormDataChange={setFormData}
        onSubmit={() => saveMutation.mutate(formData)}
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
