import { useState, useCallback, useMemo } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  fetchFaculties,
  createFaculty,
  updateFaculty,
  deleteFaculty,
  fetchPotentialDeans,
  Faculty,
  CreateFacultyPayload,
  UpdateFacultyPayload,
} from "@/lib/api/university";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { DialogTrigger } from "@/components/ui/dialog";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { useAuth } from "@/contexts/AuthContext";
import { toast } from "sonner";
import AddIcon from "@mui/icons-material/Add";
import SchoolIcon from "@mui/icons-material/School";
import ErrorOutlineIcon from "@mui/icons-material/ErrorOutline";
import { Box } from "@mui/material";
import { prodConsole } from "@/lib/production-logger";
import { FacultyFormDialog, FacultyFormData, FormErrors } from "./FacultyFormDialog";
import { FacultyTable, FacultyDeleteDialog } from "./FacultyTable";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

// Constants
const CODE_PATTERN = /^[A-Z0-9]+$/;
const QUERY_STALE_TIME = 5 * 60 * 1000; // 5 minutes

export function FacultyList() {
  const { profile, hasRole } = useAuth();
  const queryClient = useQueryClient();
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [pendingDeleteId, setPendingDeleteId] = useState<string | null>(null);
  const [editingFaculty, setEditingFaculty] = useState<Faculty | null>(null);
  const [formData, setFormData] = useState<FacultyFormData>({ name: "", code: "", dean_id: "" });
  const [formErrors, setFormErrors] = useState<FormErrors>({});

  const tenantId = profile?.tenant_id;
  const organizationId = profile?.organization_id ?? profile?.school_id;
  const canMutateFaculties = hasRole("admin");

  const { data: faculties = [], isLoading, isError, error } = useQuery({
    queryKey: ["faculties", tenantId],
    queryFn: async () => {
      if (!tenantId) return [];
      return fetchFaculties(tenantId);
    },
    enabled: !!tenantId,
    staleTime: QUERY_STALE_TIME,
    retry: 2
  });

  const {
    data: potentialDeans = [],
    isError: isPotentialDeansError,
    error: potentialDeansError,
    isFetching: isFetchingPotentialDeans,
    refetch: refetchPotentialDeans,
  } = useQuery({
    queryKey: ["potential-deans", tenantId],
    queryFn: async () => {
      if (!tenantId) return [];
      return fetchPotentialDeans();
    },
    enabled: !!tenantId,
    staleTime: QUERY_STALE_TIME
  });

  const pendingDeleteFaculty = useMemo(() =>
    faculties?.find((f: Faculty) => f.id === pendingDeleteId),
    [faculties, pendingDeleteId]
  );

  const validateForm = useCallback((data: FacultyFormData): FormErrors => {
    const errors: FormErrors = {};
    const trimmedName = data.name.trim();
    const trimmedCode = data.code.trim();
    if (!trimmedName) errors.name = "Faculty name is required";
    else if (trimmedName.length < 3) errors.name = "Faculty name must be at least 3 characters";
    if (!trimmedCode) errors.code = "Code is required";
    else if (!CODE_PATTERN.test(trimmedCode)) errors.code = "Code must contain only uppercase letters and numbers";
    else if (trimmedCode.length < 2) errors.code = "Code must be at least 2 characters";
    return errors;
  }, []);

  const createMutation = useMutation({
    mutationFn: async (data: FacultyFormData) => {
      if (!tenantId || !organizationId) throw new Error("No school context");
      const payload: CreateFacultyPayload = {
        organization_id: organizationId,
        faculty_name: data.name.trim(),
        faculty_code: data.code.trim().toUpperCase(),
        ...(data.dean_id ? { dean_id: data.dean_id } : {})
      };
      return createFaculty(payload);
    },
    onSuccess: async () => { await queryClient.invalidateQueries({ queryKey: ["faculties", tenantId] }); toast.success("Faculty created successfully"); closeDialog(); },
    onError: (error: Error) => {
      prodConsole.error("Error creating faculty:", error);
      toast.error(error.message.includes("duplicate") || error.message.includes("already exists") ? "A faculty with this code already exists" : "Failed to create faculty. Please try again.");
    }
  });

  const updateMutation = useMutation({
    mutationFn: async ({ id, ...data }: FacultyFormData & { id: string }) => {
      if (!tenantId) throw new Error("No tenant context");
      const payload: UpdateFacultyPayload = { faculty_name: data.name.trim(), faculty_code: data.code.trim().toUpperCase(), dean_id: data.dean_id || null };
      return updateFaculty(id, payload);
    },
    onSuccess: async () => { await queryClient.invalidateQueries({ queryKey: ["faculties", tenantId] }); toast.success("Faculty updated successfully"); closeDialog(); },
    onError: (error: Error) => {
      prodConsole.error("Error updating faculty:", error);
      toast.error(error.message.includes("duplicate") || error.message.includes("already exists") ? "A faculty with this code already exists" : "Failed to update faculty. Please try again.");
    }
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      if (!tenantId) throw new Error("No tenant context");
      return deleteFaculty(id);
    },
    onSuccess: async () => { await queryClient.invalidateQueries({ queryKey: ["faculties", tenantId] }); toast.success("Faculty deleted successfully"); setDeleteDialogOpen(false); setPendingDeleteId(null); },
    onError: (error: Error) => {
      prodConsole.error("Error deleting faculty:", error);
      toast.error(error.message.includes("foreign key") || error.message.includes("departments") ? "Cannot delete faculty with associated departments. Remove departments first." : "Failed to delete faculty. Please try again.");
    }
  });

  const closeDialog = useCallback(() => { setIsDialogOpen(false); setEditingFaculty(null); setFormData({ name: "", code: "", dean_id: "" }); setFormErrors({}); }, []);

  const handleSubmit = useCallback((e: React.FormEvent) => {
    e.preventDefault();
    const errors = validateForm(formData);
    if (Object.keys(errors).length > 0) { setFormErrors(errors); return; }
    setFormErrors({});
    if (editingFaculty) { updateMutation.mutate({ id: editingFaculty.id, ...formData }); }
    else { createMutation.mutate(formData); }
  }, [formData, editingFaculty, validateForm, createMutation, updateMutation]);

  const handleDeleteClick = useCallback((id: string) => { setPendingDeleteId(id); setDeleteDialogOpen(true); }, []);
  const confirmDelete = useCallback(() => { if (pendingDeleteId) deleteMutation.mutate(pendingDeleteId); }, [pendingDeleteId, deleteMutation]);

  const openEdit = useCallback((faculty: Faculty) => {
    setEditingFaculty(faculty);
    setFormData({ name: faculty.name, code: faculty.code, dean_id: faculty.dean_id || "" });
    setFormErrors({});
    setIsDialogOpen(true);
  }, []);

  const openCreate = useCallback(() => { setEditingFaculty(null); setFormData({ name: "", code: "", dean_id: "" }); setFormErrors({}); }, []);

  const handleInputChange = useCallback((field: keyof FacultyFormData, value: string) => {
    setFormData(prev => ({ ...prev, [field]: value }));
    if (formErrors[field as keyof FormErrors]) setFormErrors(prev => ({ ...prev, [field]: undefined }));
  }, [formErrors]);

  if (isLoading) {
    return (<Card><CardContent sx={{ py: 4 }}><Box sx={{ textAlign: 'center', color: 'text.secondary' }}>Loading faculties...</Box></CardContent></Card>);
  }

  if (isError) {
    return (<Card><CardContent sx={{ py: 4 }}><Alert variant="destructive"><ErrorOutlineIcon sx={{ height: 16, width: 16 }} /><AlertDescription>Failed to load faculties: {error instanceof Error ? error.message : "Unknown error"}</AlertDescription></Alert></CardContent></Card>);
  }

  const isMutating = createMutation.isPending || updateMutation.isPending;

  return (
    <Card>
      <CardHeader sx={{ display: 'flex', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          <SchoolIcon sx={{ height: 20, width: 20 }} />
          Faculties
        </CardTitle>
        {canMutateFaculties && (
          <DialogTrigger asChild>
            <Button onClick={() => { openCreate(); setIsDialogOpen(true); }}>
              <AddIcon sx={{ height: 16, width: 16, mr: 1 }} />
              Add Faculty
            </Button>
          </DialogTrigger>
        )}
      </CardHeader>
      <CardContent>
        {canMutateFaculties ? (
          <FacultyTable faculties={faculties} onEdit={openEdit} onDeleteClick={handleDeleteClick} />
        ) : (
          <Table>
            <TableHeader><TableRow><TableHead>Code</TableHead><TableHead>Name</TableHead><TableHead>Dean</TableHead></TableRow></TableHeader>
            <TableBody>
              {faculties.map((faculty) => (
                <TableRow key={faculty.id}>
                  <TableCell sx={{ fontWeight: 500 }}>{faculty.code}</TableCell>
                  <TableCell>{faculty.name}</TableCell>
                  <TableCell>{faculty.dean ? `${faculty.dean.first_name} ${faculty.dean.last_name}` : "Unassigned"}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </CardContent>

      {canMutateFaculties && (
        <>
          <FacultyFormDialog
            isOpen={isDialogOpen} onClose={closeDialog} editingFaculty={editingFaculty}
            formData={formData} formErrors={formErrors} potentialDeans={potentialDeans}
            potentialDeansError={isPotentialDeansError ? potentialDeansError : null}
            isFetchingPotentialDeans={isFetchingPotentialDeans}
            onRetryPotentialDeans={() => { void refetchPotentialDeans(); }}
            isMutating={isMutating} onSubmit={handleSubmit} onInputChange={handleInputChange}
            onOpenCreate={openCreate}
          />
          <FacultyDeleteDialog
            open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}
            facultyName={pendingDeleteFaculty?.name || "this faculty"}
            isPending={deleteMutation.isPending} onConfirm={confirmDelete}
          />
        </>
      )}
    </Card>
  );
}
