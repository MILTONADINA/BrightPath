import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import AddIcon from "@mui/icons-material/Add";
import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import type { Department, SimpleFaculty } from "@/lib/api/university";
import {
  type DepartmentFormData,
  type FormErrors,
} from "./DepartmentFormDialog.types";

const MAX_CODE_LENGTH = 10;

interface DepartmentFormDialogProps {
  isDialogOpen: boolean;
  setIsDialogOpen: (open: boolean) => void;
  editingDept: Department | null;
  formData: DepartmentFormData;
  formErrors: FormErrors;
  isMutating: boolean;
  faculties: SimpleFaculty[];
  facultiesError: Error | null;
  isFetchingFaculties: boolean;
  onRetryFaculties: () => void;
  onOpenCreate: () => void;
  onCloseDialog: () => void;
  onSubmit: (e: React.FormEvent) => void;
  onInputChange: (field: keyof DepartmentFormData, value: string) => void;
}

export function DepartmentFormDialog({
  isDialogOpen,
  setIsDialogOpen,
  editingDept,
  formData,
  formErrors,
  isMutating,
  faculties,
  facultiesError,
  isFetchingFaculties,
  onRetryFaculties,
  onOpenCreate,
  onCloseDialog,
  onSubmit,
  onInputChange,
}: DepartmentFormDialogProps) {
  return (
    <Dialog open={isDialogOpen} onOpenChange={(open) => { if (!open) onCloseDialog(); else setIsDialogOpen(true); }}>
      <DialogTrigger asChild>
        <Button onClick={onOpenCreate}>
          <AddIcon sx={{ height: 16, width: 16, mr: 1 }} />
          Add Department
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{editingDept ? "Edit Department" : "Add New Department"}</DialogTitle>
        </DialogHeader>
        <Box component="form" onSubmit={onSubmit} sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            <Label htmlFor="dept-name">Department Name</Label>
            <Input
              id="dept-name"
              value={formData.name}
              onChange={e => onInputChange("name", e.target.value)}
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
              onChange={e => onInputChange("code", e.target.value.toUpperCase())}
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
            {facultiesError && (
              <Alert
                severity="error"
                role="alert"
                action={
                  <Button
                    size="small"
                    onClick={onRetryFaculties}
                    disabled={isFetchingFaculties}
                  >
                    {isFetchingFaculties ? "Retrying..." : "Retry"}
                  </Button>
                }
              >
                Faculties could not be loaded. Retry before saving this department.
              </Alert>
            )}
            <Select
              value={formData.faculty_id}
              onValueChange={val => onInputChange("faculty_id", val)}
              disabled={!!facultiesError}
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
            disabled={isMutating || !!facultiesError}
          >
            {isMutating ? "Saving..." : (editingDept ? "Update Department" : "Create Department")}
          </Button>
        </Box>
      </DialogContent>
    </Dialog>
  );
}
