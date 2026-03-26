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
  SimpleFaculty,
} from "@/lib/api/university";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter, DialogDescription } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { useAuth } from "@/contexts/AuthContext";
import { toast } from "sonner";
import AddIcon from "@mui/icons-material/Add";
import EditIcon from "@mui/icons-material/Edit";
import DeleteIcon from "@mui/icons-material/Delete";
import AccountBalanceIcon from "@mui/icons-material/AccountBalance";
import ErrorOutlineIcon from "@mui/icons-material/ErrorOutline";
import { Box } from "@mui/material";
import { prodConsole } from "@/lib/production-logger";

// Constants
const MAX_CODE_LENGTH = 10;
const CODE_PATTERN = /^[A-Z0-9]+$/;
const QUERY_STALE_TIME = 5 * 60 * 1000; // 5 minutes

interface DepartmentFormData {
  name: string;
  code: string;
  faculty_id: string;
}

interface FormErrors {
  name?: string;
  code?: string;
  faculty_id?: string;
}

export function DepartmentList() {
  const { profile } = useAuth();
  const queryClient = useQueryClient();
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [pendingDeleteId, setPendingDeleteId] = useState<string | null>(null);
  const [editingDept, setEditingDept] = useState<Department | null>(null);
  const [formData, setFormData] = useState<DepartmentFormData>({ name: "", code: "", faculty_id: "" });
  const [formErrors, setFormErrors] = useState<FormErrors>({});

  const tenantId = profile?.tenant_id;

  // Query: Fetch faculties for dropdown via backend API
  const { data: faculties = [] } = useQuery({
    queryKey: ["faculties-simple", tenantId],
    queryFn: async () => {
      if (!tenantId) return [];
      return fetchFacultiesSimple();
    },
    enabled: !!tenantId,
    staleTime: QUERY_STALE_TIME
  });

  // Query: Fetch departments via backend API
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

  // Memoized pending delete department for showing in dialog
  const pendingDeleteDept = useMemo(() => 
    departments?.find((d: Department) => d.id === pendingDeleteId),
    [departments, pendingDeleteId]
  );

  // Validation function
  const validateForm = useCallback((data: DepartmentFormData): FormErrors => {
    const errors: FormErrors = {};
    
    const trimmedName = data.name.trim();
    const trimmedCode = data.code.trim();
    
    if (!trimmedName) {
      errors.name = "Department name is required";
    } else if (trimmedName.length < 3) {
      errors.name = "Department name must be at least 3 characters";
    }
    
    if (!trimmedCode) {
      errors.code = "Code is required";
    } else if (!CODE_PATTERN.test(trimmedCode)) {
      errors.code = "Code must contain only uppercase letters and numbers";
    } else if (trimmedCode.length < 2) {
      errors.code = "Code must be at least 2 characters";
    }
    
    if (!data.faculty_id) {
      errors.faculty_id = "Please select a faculty";
    }
    
    return errors;
  }, []);

  // Mutation: Create department via backend API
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
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["departments", tenantId] });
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

  // Mutation: Update department via backend API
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
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["departments", tenantId] });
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

  // Mutation: Delete department via backend API
  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      if (!tenantId) throw new Error("No tenant context");
      return deleteDepartment(id);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["departments", tenantId] });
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

  // Handlers
  const closeDialog = useCallback(() => {
    setIsDialogOpen(false);
    setEditingDept(null);
    setFormData({ name: "", code: "", faculty_id: "" });
    setFormErrors({});
  }, []);

  const handleSubmit = useCallback((e: React.FormEvent) => {
    e.preventDefault();
    
    const errors = validateForm(formData);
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
  }, [formData, editingDept, validateForm, createMutation, updateMutation]);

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
    setFormData({ 
      name: dept.name, 
      code: dept.code, 
      faculty_id: dept.faculty_id 
    }); 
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

  // Loading state
  if (isLoading) {
    return (
      <Card>
        <CardContent sx={{ py: 4 }}>
          <Box sx={{ textAlign: 'center', color: 'text.secondary' }}>Loading departments...</Box>
        </CardContent>
      </Card>
    );
  }

  // Error state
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
        <Dialog open={isDialogOpen} onOpenChange={(open) => { if (!open) closeDialog(); else setIsDialogOpen(true); }}>
          <DialogTrigger asChild>
            <Button onClick={openCreate}>
              <AddIcon sx={{ height: 16, width: 16, mr: 1 }} />
              Add Department
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>{editingDept ? "Edit Department" : "Add New Department"}</DialogTitle>
            </DialogHeader>
            <Box component="form" onSubmit={handleSubmit} sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                <Label htmlFor="dept-name">Department Name</Label>
                <Input 
                  id="dept-name" 
                  value={formData.name} 
                  onChange={e => handleInputChange("name", e.target.value)} 
                  placeholder="e.g., Department of Civil Engineering"
                  aria-invalid={!!formErrors.name}
                  aria-describedby={formErrors.name ? "name-error" : undefined}
                />
                {formErrors.name && (
                  <Box component="p" id="name-error" sx={{ fontSize: '0.875rem', color: 'error.main' }} role="alert">
                    {formErrors.name}
                  </Box>
                )}
              </Box>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                <Label htmlFor="dept-code">Code (e.g., CIV)</Label>
                <Input 
                  id="dept-code" 
                  value={formData.code} 
                  onChange={e => handleInputChange("code", e.target.value.toUpperCase())} 
                  placeholder="e.g., CIV"
                  maxLength={MAX_CODE_LENGTH}
                  aria-invalid={!!formErrors.code}
                  aria-describedby={formErrors.code ? "code-error" : undefined}
                />
                {formErrors.code && (
                  <Box component="p" id="code-error" sx={{ fontSize: '0.875rem', color: 'error.main' }} role="alert">
                    {formErrors.code}
                  </Box>
                )}
              </Box>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                <Label htmlFor="dept-faculty">Faculty</Label>
                <Select 
                  value={formData.faculty_id} 
                  onValueChange={val => handleInputChange("faculty_id", val)}
                >
                  <SelectTrigger 
                    id="dept-faculty"
                    aria-invalid={!!formErrors.faculty_id}
                    aria-describedby={formErrors.faculty_id ? "faculty-error" : undefined}
                  >
                    <SelectValue placeholder="Select Faculty" />
                  </SelectTrigger>
                  <SelectContent>
                    {faculties.map((f: SimpleFaculty) => (
                      <SelectItem key={f.id} value={f.id}>{f.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {formErrors.faculty_id && (
                  <Box component="p" id="faculty-error" sx={{ fontSize: '0.875rem', color: 'error.main' }} role="alert">
                    {formErrors.faculty_id}
                  </Box>
                )}
              </Box>
              <Button 
                type="submit" 
                sx={{ width: '100%' }}
                disabled={isMutating}
              >
                {isMutating ? "Saving..." : (editingDept ? "Update Department" : "Create Department")}
              </Button>
            </Box>
          </DialogContent>
        </Dialog>
      </CardHeader>
      <CardContent>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Code</TableHead>
              <TableHead>Name</TableHead>
              <TableHead>Faculty</TableHead>
              <TableHead>Chair</TableHead>
              <TableHead sx={{ textAlign: 'right' }}>Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {departments.length === 0 ? (
               <TableRow>
                 <TableCell colSpan={5} sx={{ textAlign: 'center', color: 'text.secondary', py: 4 }}>
                   No departments found. Create one to get started.
                 </TableCell>
               </TableRow>
            ) : (
                departments.map((dept: Department) => (
                  <TableRow key={dept.id}>
                    <TableCell sx={{ fontWeight: 500 }}>{dept.code}</TableCell>
                    <TableCell>{dept.name}</TableCell>
                    <TableCell>{dept.faculty?.name || "-"}</TableCell>
                    <TableCell>
                      {dept.chair ? `${dept.chair.first_name} ${dept.chair.last_name}` : "Unassigned"}
                    </TableCell>
                    <TableCell sx={{ textAlign: 'right' }}>
                      <Button 
                        variant="ghost" 
                        size="sm" 
                        onClick={() => openEdit(dept)}
                        aria-label={`Edit ${dept.name}`}
                      >
                        <EditIcon sx={{ height: 16, width: 16, color: 'text.secondary' }} />
                      </Button>
                      <Button 
                        variant="ghost" 
                        size="sm" 
                        onClick={() => handleDeleteClick(dept.id)}
                        aria-label={`Delete ${dept.name}`}
                      >
                        <DeleteIcon sx={{ height: 16, width: 16, color: 'error.main' }} />
                      </Button>
                    </TableCell>
                  </TableRow>
                ))
            )}
          </TableBody>
        </Table>
      </CardContent>

      {/* Delete Confirmation Dialog */}
      <Dialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Confirm Deletion</DialogTitle>
            <DialogDescription>
              Are you sure you want to delete <strong>{pendingDeleteDept?.name || "this department"}</strong>?
              This action cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button 
              variant="outline" 
              onClick={() => setDeleteDialogOpen(false)}
              aria-label="Cancel deletion"
            >
              Cancel
            </Button>
            <Button 
              variant="destructive" 
              onClick={confirmDelete}
              disabled={deleteMutation.isPending}
            >
              {deleteMutation.isPending ? "Deleting..." : "Delete Department"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Card>
  );
}
