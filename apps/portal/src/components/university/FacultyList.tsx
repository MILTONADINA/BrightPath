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
  PotentialDean,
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
import SchoolIcon from "@mui/icons-material/School";
import ErrorOutlineIcon from "@mui/icons-material/ErrorOutline";
import { Box } from "@mui/material";
import { prodConsole } from "@/lib/production-logger";

// Constants
const MAX_CODE_LENGTH = 10;
const CODE_PATTERN = /^[A-Z0-9]+$/;
const QUERY_STALE_TIME = 5 * 60 * 1000; // 5 minutes

interface FacultyFormData {
  name: string;
  code: string;
  dean_id: string;
}

interface FormErrors {
  name?: string;
  code?: string;
}

export function FacultyList() {
  const { profile } = useAuth();
  const queryClient = useQueryClient();
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [pendingDeleteId, setPendingDeleteId] = useState<string | null>(null);
  const [editingFaculty, setEditingFaculty] = useState<Faculty | null>(null);
  const [formData, setFormData] = useState<FacultyFormData>({ name: "", code: "", dean_id: "" });
  const [formErrors, setFormErrors] = useState<FormErrors>({});

  const tenantId = profile?.tenant_id;

  // Query: Fetch faculties via backend API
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

  // Query: Fetch potential deans via backend API
  const { data: potentialDeans = [] } = useQuery({
    queryKey: ["potential-deans", tenantId],
    queryFn: async () => {
      if (!tenantId) return [];
      return fetchPotentialDeans();
    },
    enabled: !!tenantId,
    staleTime: QUERY_STALE_TIME
  });

  // Memoized pending delete faculty for showing in dialog
  const pendingDeleteFaculty = useMemo(() => 
    faculties?.find((f: Faculty) => f.id === pendingDeleteId),
    [faculties, pendingDeleteId]
  );

  // Validation function
  const validateForm = useCallback((data: FacultyFormData): FormErrors => {
    const errors: FormErrors = {};
    
    const trimmedName = data.name.trim();
    const trimmedCode = data.code.trim();
    
    if (!trimmedName) {
      errors.name = "Faculty name is required";
    } else if (trimmedName.length < 3) {
      errors.name = "Faculty name must be at least 3 characters";
    }
    
    if (!trimmedCode) {
      errors.code = "Code is required";
    } else if (!CODE_PATTERN.test(trimmedCode)) {
      errors.code = "Code must contain only uppercase letters and numbers";
    } else if (trimmedCode.length < 2) {
      errors.code = "Code must be at least 2 characters";
    }
    
    return errors;
  }, []);

  // Mutation: Create faculty via backend API
  const createMutation = useMutation({
    mutationFn: async (data: FacultyFormData) => {
      if (!tenantId) throw new Error("No tenant context");
      
      const payload: CreateFacultyPayload = { 
        faculty_name: data.name.trim(), 
        faculty_code: data.code.trim().toUpperCase(), 
        ...(data.dean_id ? { dean_id: data.dean_id } : {})
      };
      
      return createFaculty(payload);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["faculties", tenantId] });
      toast.success("Faculty created successfully");
      closeDialog();
    },
    onError: (error: Error) => {
      prodConsole.error("Error creating faculty:", error);
      const message = error.message.includes("duplicate") || error.message.includes("already exists")
        ? "A faculty with this code already exists"
        : "Failed to create faculty. Please try again.";
      toast.error(message);
    }
  });

  // Mutation: Update faculty via backend API
  const updateMutation = useMutation({
    mutationFn: async ({ id, ...data }: FacultyFormData & { id: string }) => {
      if (!tenantId) throw new Error("No tenant context");
      
      const payload: UpdateFacultyPayload = { 
        faculty_name: data.name.trim(), 
        faculty_code: data.code.trim().toUpperCase(),
        dean_id: data.dean_id || null
      };
      
      return updateFaculty(id, payload);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["faculties", tenantId] });
      toast.success("Faculty updated successfully");
      closeDialog();
    },
    onError: (error: Error) => {
      prodConsole.error("Error updating faculty:", error);
      const message = error.message.includes("duplicate") || error.message.includes("already exists")
        ? "A faculty with this code already exists"
        : "Failed to update faculty. Please try again.";
      toast.error(message);
    }
  });

  // Mutation: Delete faculty via backend API
  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      if (!tenantId) throw new Error("No tenant context");
      return deleteFaculty(id);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["faculties", tenantId] });
      toast.success("Faculty deleted successfully");
      setDeleteDialogOpen(false);
      setPendingDeleteId(null);
    },
    onError: (error: Error) => {
      prodConsole.error("Error deleting faculty:", error);
      const message = error.message.includes("foreign key") || error.message.includes("departments")
        ? "Cannot delete faculty with associated departments. Remove departments first."
        : "Failed to delete faculty. Please try again.";
      toast.error(message);
    }
  });

  // Handlers
  const closeDialog = useCallback(() => {
    setIsDialogOpen(false);
    setEditingFaculty(null);
    setFormData({ name: "", code: "", dean_id: "" });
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
    
    if (editingFaculty) {
      updateMutation.mutate({ id: editingFaculty.id, ...formData });
    } else {
      createMutation.mutate(formData);
    }
  }, [formData, editingFaculty, validateForm, createMutation, updateMutation]);

  const handleDeleteClick = useCallback((id: string) => {
    setPendingDeleteId(id);
    setDeleteDialogOpen(true);
  }, []);

  const confirmDelete = useCallback(() => {
    if (pendingDeleteId) {
      deleteMutation.mutate(pendingDeleteId);
    }
  }, [pendingDeleteId, deleteMutation]);

  const openEdit = useCallback((faculty: Faculty) => {
    setEditingFaculty(faculty);
    setFormData({ 
      name: faculty.name, 
      code: faculty.code, 
      dean_id: faculty.dean_id || ""
    }); 
    setFormErrors({});
    setIsDialogOpen(true);
  }, []);

  const openCreate = useCallback(() => {
    setEditingFaculty(null);
    setFormData({ name: "", code: "", dean_id: "" });
    setFormErrors({});
  }, []);

  const handleInputChange = useCallback((field: keyof FacultyFormData, value: string) => {
    setFormData(prev => ({ ...prev, [field]: value }));
    // Clear error when user starts typing
    if (formErrors[field as keyof FormErrors]) {
      setFormErrors(prev => ({ ...prev, [field]: undefined }));
    }
  }, [formErrors]);

  // Loading state
  if (isLoading) {
    return (
      <Card>
        <CardContent sx={{ py: 4 }}>
          <Box sx={{ textAlign: 'center', color: 'text.secondary' }}>Loading faculties...</Box>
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
              Failed to load faculties: {error instanceof Error ? error.message : "Unknown error"}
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
          <SchoolIcon sx={{ height: 20, width: 20 }} />
          Faculties
        </CardTitle>
        <Dialog open={isDialogOpen} onOpenChange={(open) => { if (!open) closeDialog(); else setIsDialogOpen(true); }}>
          <DialogTrigger asChild>
            <Button onClick={openCreate}>
              <AddIcon sx={{ height: 16, width: 16, mr: 1 }} />
              Add Faculty
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>{editingFaculty ? "Edit Faculty" : "Add New Faculty"}</DialogTitle>
            </DialogHeader>
            <Box component="form" onSubmit={handleSubmit} sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                <Label htmlFor="faculty-name">Faculty Name</Label>
                <Input 
                  id="faculty-name" 
                  value={formData.name} 
                  onChange={e => handleInputChange("name", e.target.value)} 
                  placeholder="e.g., Faculty of Engineering"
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
                <Label htmlFor="faculty-code">Code (e.g., FOE)</Label>
                <Input 
                  id="faculty-code" 
                  value={formData.code} 
                  onChange={e => handleInputChange("code", e.target.value.toUpperCase())} 
                  placeholder="e.g., FOE"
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
                <Label htmlFor="faculty-dean">Dean (Optional)</Label>
                <Select 
                  value={formData.dean_id} 
                  onValueChange={(value) => handleInputChange("dean_id", value)}
                >
                  <SelectTrigger id="faculty-dean">
                    <SelectValue placeholder="Select a dean" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="">None</SelectItem>
                    {potentialDeans.map((user: PotentialDean) => (
                      <SelectItem key={user.id} value={user.id}>
                        {user.first_name} {user.last_name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Box>
              <Button 
                type="submit" 
                sx={{ width: '100%' }}
                disabled={isMutating}
              >
                {isMutating ? "Saving..." : (editingFaculty ? "Update Faculty" : "Create Faculty")}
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
              <TableHead>Dean</TableHead>
              <TableHead sx={{ textAlign: 'right' }}>Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {faculties.length === 0 ? (
               <TableRow>
                 <TableCell colSpan={4} sx={{ textAlign: 'center', color: 'text.secondary', py: 4 }}>
                   No faculties found. Create one to get started.
                 </TableCell>
               </TableRow>
            ) : (
                faculties.map((faculty: Faculty) => (
                  <TableRow key={faculty.id}>
                    <TableCell sx={{ fontWeight: 500 }}>{faculty.code}</TableCell>
                    <TableCell>{faculty.name}</TableCell>
                    <TableCell>
                      {faculty.dean ? `${faculty.dean.first_name} ${faculty.dean.last_name}` : "Unassigned"}
                    </TableCell>
                    <TableCell sx={{ textAlign: 'right' }}>
                      <Button 
                        variant="ghost" 
                        size="sm" 
                        onClick={() => openEdit(faculty)}
                        aria-label={`Edit ${faculty.name}`}
                      >
                        <EditIcon sx={{ height: 16, width: 16, color: 'text.secondary' }} />
                      </Button>
                      <Button 
                        variant="ghost" 
                        size="sm" 
                        onClick={() => handleDeleteClick(faculty.id)}
                        aria-label={`Delete ${faculty.name}`}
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
              Are you sure you want to delete <strong>{pendingDeleteFaculty?.name || "this faculty"}</strong>? 
              This will also delete all associated departments. This action cannot be undone.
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
              {deleteMutation.isPending ? "Deleting..." : "Delete Faculty"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Card>
  );
}
