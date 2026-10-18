import { useState, useCallback, useMemo } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  fetchDepartments,
  fetchFacultiesSimple,
  createDepartment,
  updateDepartment,
  deleteDepartment,
  Department,
  CreateDepartmentPayload,
  UpdateDepartmentPayload,
} from "@/lib/api/university";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { useAuth } from "@/contexts/AuthContext";
import { toast } from "sonner";
import AccountBalanceIcon from "@mui/icons-material/AccountBalance";
import ErrorOutlineIcon from "@mui/icons-material/ErrorOutline";
import { Box } from "@mui/material";
import { prodConsole } from "@/lib/production-logger";
import { DepartmentFormDialog } from "./DepartmentFormDialog";
import { validateDepartmentForm, type DepartmentFormData, type FormErrors } from "./DepartmentFormDialog.types";
import { DepartmentTable, DeleteConfirmDialog } from "./DepartmentTable";

const QUERY_STALE_TIME = 5 * 60 * 1000; // 5 minutes

export function DepartmentList() {
  const { profile, hasRole } = useAuth();
  const queryClient = useQueryClient();
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [pendingDeleteId, setPendingDeleteId] = useState<string | null>(null);
  const [editingDept, setEditingDept] = useState<Department | null>(null);
  const [formData, setFormData] = useState<DepartmentFormData>({ name: "", code: "", faculty_id: "" });
  const [formErrors, setFormErrors] = useState<FormErrors>({});

  const tenantId = profile?.tenant_id;
  const canMutateDepartments = hasRole("admin");

  const {
    data: faculties = [],
    isError: isFacultiesError,
    error: facultiesError,
    isFetching: isFetchingFaculties,
    refetch: refetchFaculties,
  } = useQuery({
    queryKey: ["faculties-simple", tenantId],
    queryFn: async () => {
      if (!tenantId) return [];
      return fetchFacultiesSimple();
    },
    enabled: !!tenantId && canMutateDepartments,
    staleTime: QUERY_STALE_TIME
  });

  const { data: departments = [], isLoading, isError, error } = useQuery({
    queryKey: ["departments", tenantId],
    queryFn: async () => {
      if (!tenantId) return [];
      return fetchDepartments();
    },
    enabled: !!tenantId,
    staleTime: QUERY_STALE_TIME,
    retry: 2
  });

  const pendingDeleteDept = useMemo(() =>
    departments?.find((d: Department) => d.id === pendingDeleteId),
    [departments, pendingDeleteId]
  );

  const createMutation = useMutation({
    mutationFn: async (data: DepartmentFormData) => {
      if (!tenantId) throw new Error("No tenant context");
      const payload: CreateDepartmentPayload = {
        name: data.name.trim(),
        code: data.code.trim().toUpperCase(),
        faculty_id: data.faculty_id
      };
      return createDepartment(payload);
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["departments", tenantId] });
      toast.success("Department created successfully");
      closeDialog();
    },
    onError: (error: Error) => {
      prodConsole.error("Error creating department:", error);
      const message = error.message.includes("duplicate") || error.message.includes("already exists")
        ? "A department with this code already exists"
        : "Failed to create department. Please try again.";
      toast.error(message);
    }
  });

  const updateMutation = useMutation({
    mutationFn: async ({ id, ...data }: DepartmentFormData & { id: string }) => {
      if (!tenantId) throw new Error("No tenant context");
      const payload: UpdateDepartmentPayload = {
        name: data.name.trim(),
        code: data.code.trim().toUpperCase(),
        faculty_id: data.faculty_id
      };
      return updateDepartment(id, payload);
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["departments", tenantId] });
      toast.success("Department updated successfully");
      closeDialog();
    },
    onError: (error: Error) => {
      prodConsole.error("Error updating department:", error);
      const message = error.message.includes("duplicate") || error.message.includes("already exists")
        ? "A department with this code already exists"
        : "Failed to update department. Please try again.";
      toast.error(message);
    }
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      if (!tenantId) throw new Error("No tenant context");
      return deleteDepartment(id);
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["departments", tenantId] });
      toast.success("Department deleted successfully");
      setDeleteDialogOpen(false);
      setPendingDeleteId(null);
    },
    onError: (error: Error) => {
      prodConsole.error("Error deleting department:", error);
      const message = error.message.includes("programs") || error.message.includes("courses")
        ? "Cannot delete department with associated programs or courses. Remove them first."
        : "Failed to delete department. Please try again.";
      toast.error(message);
    }
  });

  const closeDialog = useCallback(() => {
    setIsDialogOpen(false);
    setEditingDept(null);
    setFormData({ name: "", code: "", faculty_id: "" });
    setFormErrors({});
  }, []);

  const handleSubmit = useCallback((e: React.FormEvent) => {
    e.preventDefault();
    const errors = validateDepartmentForm(formData);
    if (Object.keys(errors).length > 0) {
      setFormErrors(errors);
      return;
    }
    setFormErrors({});
    if (editingDept) {
      updateMutation.mutate({ id: editingDept.id, ...formData });
    } else {
      createMutation.mutate(formData);
    }
  }, [formData, editingDept, createMutation, updateMutation]);

  const handleDeleteClick = useCallback((id: string) => {
    setPendingDeleteId(id);
    setDeleteDialogOpen(true);
  }, []);

  const confirmDelete = useCallback(() => {
    if (pendingDeleteId) {
      deleteMutation.mutate(pendingDeleteId);
    }
  }, [pendingDeleteId, deleteMutation]);

  const openEdit = useCallback((dept: Department) => {
    setEditingDept(dept);
    setFormData({ name: dept.name, code: dept.code, faculty_id: dept.faculty_id });
    setFormErrors({});
    setIsDialogOpen(true);
  }, []);

  const openCreate = useCallback(() => {
    setEditingDept(null);
    setFormData({ name: "", code: "", faculty_id: "" });
    setFormErrors({});
  }, []);

  const handleInputChange = useCallback((field: keyof DepartmentFormData, value: string) => {
    setFormData(prev => ({ ...prev, [field]: value }));
    if (formErrors[field as keyof FormErrors]) {
      setFormErrors(prev => ({ ...prev, [field]: undefined }));
    }
  }, [formErrors]);

  if (isLoading) {
    return (
      <Card>
        <CardContent sx={{ py: 4 }}>
          <Box sx={{ textAlign: 'center', color: 'text.secondary' }}>Loading departments...</Box>
        </CardContent>
      </Card>
    );
  }

  if (isError) {
    return (
      <Card>
        <CardContent sx={{ py: 4 }}>
          <Alert variant="destructive">
            <ErrorOutlineIcon sx={{ height: 16, width: 16 }} />
            <AlertDescription>
              Failed to load departments: {error instanceof Error ? error.message : "Unknown error"}
            </AlertDescription>
          </Alert>
        </CardContent>
      </Card>
    );
  }

  const isMutating = createMutation.isPending || updateMutation.isPending;

  return (
    <Card>
      <CardHeader sx={{ display: 'flex', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          <AccountBalanceIcon sx={{ height: 20, width: 20 }} />
          Academic Departments
        </CardTitle>
        {canMutateDepartments && <DepartmentFormDialog
          isDialogOpen={isDialogOpen}
          setIsDialogOpen={setIsDialogOpen}
          editingDept={editingDept}
          formData={formData}
          formErrors={formErrors}
          isMutating={isMutating}
          faculties={faculties}
          facultiesError={isFacultiesError ? facultiesError : null}
          isFetchingFaculties={isFetchingFaculties}
          onRetryFaculties={() => { void refetchFaculties(); }}
          onOpenCreate={openCreate}
          onCloseDialog={closeDialog}
          onSubmit={handleSubmit}
          onInputChange={handleInputChange}
        />}
      </CardHeader>
      <CardContent>
        <DepartmentTable
          departments={departments}
          onEdit={openEdit}
          onDeleteClick={handleDeleteClick}
          readOnly={!canMutateDepartments}
        />
      </CardContent>

      {canMutateDepartments && <DeleteConfirmDialog
        open={deleteDialogOpen}
        onOpenChange={setDeleteDialogOpen}
        departmentName={pendingDeleteDept?.name || "this department"}
        isPending={deleteMutation.isPending}
        onConfirm={confirmDelete}
      />}
    </Card>
  );
}
