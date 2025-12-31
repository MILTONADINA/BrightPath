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
import MenuBookIcon from "@mui/icons-material/MenuBook";
import SearchIcon from "@mui/icons-material/Search";
import FilterListIcon from "@mui/icons-material/FilterList";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Skeleton } from "@/components/ui/skeleton";
import { PageHeader } from "@/components/shared/PageHeader";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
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

const programTypes = [
  { value: "certificate", label: "Certificate" },
  { value: "diploma", label: "Diploma" },
  { value: "associate_degree", label: "Associate Degree" },
  { value: "bachelors", label: "Bachelor's Degree" },
  { value: "masters", label: "Master's Degree" },
  { value: "doctorate", label: "Doctorate" },
  { value: "postgraduate_diploma", label: "Postgraduate Diploma" },
];

const ProgramsManagement = () => {
  const { profile } = useAuth();
  const queryClient = useQueryClient();
  const [searchQuery, setSearchQuery] = useState("");
  const [typeFilter, setTypeFilter] = useState<string>("all");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [selectedProgram, setSelectedProgram] = useState<Program | null>(null);
  const [formData, setFormData] = useState({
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

  // Fetch programs
  const { data: programs, isLoading } = useQuery({
    queryKey: ["programs", profile?.tenant_id],
    queryFn: async () => {
      if (!profile?.tenant_id) return [];

      const { data, error } = await supabase
        .from("programs")
        .select("*")
        .eq("tenant_id", profile.tenant_id)
        .order("program_name");

      if (error) throw error;
      return data as Program[];
    },
    enabled: !!profile?.tenant_id,
  });

  // Fetch enrollment counts
  const { data: enrollmentCounts } = useQuery({
    queryKey: ["program-enrollments", profile?.tenant_id],
    queryFn: async () => {
      if (!profile?.tenant_id) return {};

      const { data, error } = await supabase
        .from("student_program_enrollments")
        .select("program_id, id")
        .eq("tenant_id", profile.tenant_id)
        .eq("status", "active");

      if (error) throw error;

      const counts: Record<string, number> = {};
      data?.forEach((enrollment) => {
        counts[enrollment.program_id] = (counts[enrollment.program_id] || 0) + 1;
      });
      return counts;
    },
    enabled: !!profile?.tenant_id,
  });

  // Create/Update program
  const saveMutation = useMutation({
    mutationFn: async (data: typeof formData) => {
      if (!profile?.tenant_id || !profile?.school_id) throw new Error("Missing context");

      const programData = {
        tenant_id: profile.tenant_id,
        organization_id: profile.school_id,
        program_code: data.program_code,
        program_name: data.program_name,
        program_type: data.program_type,
        faculty: data.faculty || null,
        department: data.department || null,
        duration_years: parseFloat(data.duration_years),
        credit_hours_required: data.credit_hours_required ? parseInt(data.credit_hours_required) : null,
        description: data.description || null,
        is_active: data.is_active,
      };

      if (selectedProgram) {
        const { error } = await supabase
          .from("programs")
          .update(programData)
          .eq("id", selectedProgram.id);
        if (error) throw error;
      } else {
        const { error } = await supabase.from("programs").insert(programData);
        if (error) throw error;
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["programs"] });
      toast.success(selectedProgram ? "Program updated" : "Program created");
      setDialogOpen(false);
      resetForm();
    },
    onError: (error: Error) => {
      toast.error(error.message);
    },
  });

  // Delete program
  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("programs").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["programs"] });
      toast.success("Program deleted");
      setDeleteDialogOpen(false);
      setSelectedProgram(null);
    },
    onError: (error: Error) => {
      toast.error(error.message);
    },
  });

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
      case "diploma":
      case "postgraduate_diploma":
        return "outline";
      default:
        return "outline";
    }
  };

  if (isLoading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-10 w-64" />
        <Skeleton className="h-96" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <PageHeader
          title="Academic Programs"
          description="Manage degree and diploma programs"
        />
        <Button onClick={() => { resetForm(); setDialogOpen(true); }}>
          <AddIcon className="mr-2 h-4 w-4" />
          Add Program
        </Button>
      </div>

      {/* Stats */}
      <div className="grid gap-4 grid-cols-2 md:grid-cols-4">
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Total Programs</CardDescription>
          </CardHeader>
          <CardContent>
            <p className="text-3xl font-bold">{programs?.length || 0}</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Active Programs</CardDescription>
          </CardHeader>
          <CardContent>
            <p className="text-3xl font-bold text-success">
              {programs?.filter((p) => p.is_active).length || 0}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Total Enrollments</CardDescription>
          </CardHeader>
          <CardContent>
            <p className="text-3xl font-bold text-primary">
              {Object.values(enrollmentCounts || {}).reduce((a, b) => a + b, 0)}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Program Types</CardDescription>
          </CardHeader>
          <CardContent>
            <p className="text-3xl font-bold">
              {new Set(programs?.map((p) => p.program_type)).size || 0}
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Search and Filter */}
      <Card>
        <CardContent className="pt-6">
          <div className="flex flex-col md:flex-row gap-4">
            <div className="relative flex-1">
              <SearchIcon className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Search programs..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-10"
              />
            </div>
            <Select value={typeFilter} onValueChange={setTypeFilter}>
              <SelectTrigger className="w-full md:w-[200px]">
                <FilterListIcon className="mr-2 h-4 w-4" />
                <SelectValue placeholder="All Types" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Types</SelectItem>
                {programTypes.map((type) => (
                  <SelectItem key={type.value} value={type.value}>
                    {type.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </CardContent>
      </Card>

      {/* Programs Table */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <SchoolIcon className="h-5 w-5" />
            Programs
          </CardTitle>
          <CardDescription>
            {filteredPrograms?.length || 0} program(s) found
          </CardDescription>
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
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredPrograms.map((program) => (
                  <TableRow key={program.id}>
                    <TableCell className="font-medium">{program.program_code}</TableCell>
                    <TableCell>
                      <div>
                        <p>{program.program_name}</p>
                        {program.faculty && (
                          <p className="text-sm text-muted-foreground">{program.faculty}</p>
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
                      <div className="flex items-center gap-1">
                        <PeopleIcon className="h-4 w-4 text-muted-foreground" />
                        {enrollmentCounts?.[program.id] || 0}
                      </div>
                    </TableCell>
                    <TableCell>
                      <Badge variant={program.is_active ? "default" : "secondary"}>
                        {program.is_active ? "Active" : "Inactive"}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex items-center justify-end gap-2">
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => openEditDialog(program)}
                        >
                          <EditIcon className="h-4 w-4" />
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          className="text-destructive hover:text-destructive"
                          onClick={() => {
                            setSelectedProgram(program);
                            setDeleteDialogOpen(true);
                          }}
                        >
                          <DeleteIcon className="h-4 w-4" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          ) : (
            <div className="text-center py-12 text-muted-foreground">
              <SchoolIcon className="h-12 w-12 mx-auto mb-4 opacity-50" />
              <p>No programs found</p>
              <Button
                variant="outline"
                className="mt-4"
                onClick={() => { resetForm(); setDialogOpen(true); }}
              >
                <AddIcon className="mr-2 h-4 w-4" />
                Create Your First Program
              </Button>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Create/Edit Dialog */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>
              {selectedProgram ? "Edit Program" : "Create Program"}
            </DialogTitle>
            <DialogDescription>
              {selectedProgram
                ? "Update the program details"
                : "Add a new academic program"}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="program_code">Program Code *</Label>
                <Input
                  id="program_code"
                  placeholder="e.g., BSC-CS"
                  value={formData.program_code}
                  onChange={(e) =>
                    setFormData({ ...formData, program_code: e.target.value })
                  }
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="program_type">Program Type *</Label>
                <Select
                  value={formData.program_type}
                  onValueChange={(value) =>
                    setFormData({ ...formData, program_type: value })
                  }
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select type" />
                  </SelectTrigger>
                  <SelectContent>
                    {programTypes.map((type) => (
                      <SelectItem key={type.value} value={type.value}>
                        {type.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="program_name">Program Name *</Label>
              <Input
                id="program_name"
                placeholder="e.g., Bachelor of Science in Computer Science"
                value={formData.program_name}
                onChange={(e) =>
                  setFormData({ ...formData, program_name: e.target.value })
                }
              />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="faculty">Faculty</Label>
                <Input
                  id="faculty"
                  placeholder="e.g., Science & Technology"
                  value={formData.faculty}
                  onChange={(e) =>
                    setFormData({ ...formData, faculty: e.target.value })
                  }
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="department">Department</Label>
                <Input
                  id="department"
                  placeholder="e.g., Computer Science"
                  value={formData.department}
                  onChange={(e) =>
                    setFormData({ ...formData, department: e.target.value })
                  }
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="duration_years">Duration (Years) *</Label>
                <Input
                  id="duration_years"
                  type="number"
                  step="0.5"
                  min="0.5"
                  placeholder="4"
                  value={formData.duration_years}
                  onChange={(e) =>
                    setFormData({ ...formData, duration_years: e.target.value })
                  }
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="credit_hours">Credit Hours Required</Label>
                <Input
                  id="credit_hours"
                  type="number"
                  placeholder="120"
                  value={formData.credit_hours_required}
                  onChange={(e) =>
                    setFormData({
                      ...formData,
                      credit_hours_required: e.target.value,
                    })
                  }
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="description">Description</Label>
              <Textarea
                id="description"
                placeholder="Program description..."
                value={formData.description}
                onChange={(e) =>
                  setFormData({ ...formData, description: e.target.value })
                }
                rows={3}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDialogOpen(false)}>
              Cancel
            </Button>
            <Button
              onClick={() => saveMutation.mutate(formData)}
              disabled={
                !formData.program_code ||
                !formData.program_name ||
                !formData.program_type ||
                !formData.duration_years ||
                saveMutation.isPending
              }
            >
              {saveMutation.isPending
                ? "Saving..."
                : selectedProgram
                ? "Update"
                : "Create"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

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
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              onClick={() => selectedProgram && deleteMutation.mutate(selectedProgram.id)}
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
};

export default ProgramsManagement;
