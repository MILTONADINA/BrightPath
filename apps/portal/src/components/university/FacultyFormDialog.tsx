/**
 * Faculty Form Dialog - Create/Edit faculty
 * Extracted from FacultyList.tsx
 */

import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { PotentialDean } from "@/lib/api/university";
import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";

const MAX_CODE_LENGTH = 10;

export interface FacultyFormData {
  name: string;
  code: string;
  dean_id: string;
}

export interface FormErrors {
  name?: string;
  code?: string;
}

interface FacultyFormDialogProps {
  isOpen: boolean;
  onClose: () => void;
  editingFaculty: { id: string; name: string } | null;
  formData: FacultyFormData;
  formErrors: FormErrors;
  potentialDeans: PotentialDean[];
  potentialDeansError: Error | null;
  isFetchingPotentialDeans: boolean;
  onRetryPotentialDeans: () => void;
  isMutating: boolean;
  onSubmit: (e: React.FormEvent) => void;
  onInputChange: (field: keyof FacultyFormData, value: string) => void;
  onOpenCreate: () => void;
}

export function FacultyFormDialog({
  isOpen,
  onClose,
  editingFaculty,
  formData,
  formErrors,
  potentialDeans,
  potentialDeansError,
  isFetchingPotentialDeans,
  onRetryPotentialDeans,
  isMutating,
  onSubmit,
  onInputChange,
  onOpenCreate,
}: FacultyFormDialogProps) {
  return (
    <Dialog open={isOpen} onOpenChange={(open) => { if (!open) onClose(); else onOpenCreate(); }}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{editingFaculty ? "Edit Faculty" : "Add New Faculty"}</DialogTitle>
        </DialogHeader>
        <Box component="form" onSubmit={onSubmit} sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            <Label htmlFor="faculty-name">Faculty Name</Label>
            <Input
              id="faculty-name"
              value={formData.name}
              onChange={e => onInputChange("name", e.target.value)}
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
              onChange={e => onInputChange("code", e.target.value.toUpperCase())}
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
            {potentialDeansError && (
              <Alert
                severity="error"
                role="alert"
                action={
                  <Button
                    size="small"
                    onClick={onRetryPotentialDeans}
                    disabled={isFetchingPotentialDeans}
                  >
                    {isFetchingPotentialDeans ? "Retrying..." : "Retry"}
                  </Button>
                }
              >
                Eligible deans could not be loaded. Retry before saving this faculty.
              </Alert>
            )}
            <Select
              value={formData.dean_id}
              onValueChange={(value) => onInputChange("dean_id", value)}
              disabled={!!potentialDeansError}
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
            disabled={isMutating || !!potentialDeansError}
          >
            {isMutating ? "Saving..." : (editingFaculty ? "Update Faculty" : "Create Faculty")}
          </Button>
        </Box>
      </DialogContent>
    </Dialog>
  );
}
