import { useState, useEffect } from "react";
import Box from "@mui/material/Box";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useCreateDepartment, useUpdateDepartment } from "@/hooks/queries/useStaff";
import type { Department } from "@/hooks/useDepartments";

interface CreateDepartmentDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  department?: Department;
}

export function CreateDepartmentDialog({ open, onOpenChange, department }: CreateDepartmentDialogProps) {
  const createMutation = useCreateDepartment();
  const updateMutation = useUpdateDepartment();

  const [formData, setFormData] = useState({
    name: "",
    code: "",
    description: "",
    type: "academic" as "academic" | "administrative",
    tags: [] as string[],
  });

  useEffect(() => {
    if (department) {
      setFormData({
        name: department.name || "",
        code: department.code || "",
        description: department.description || "",
        type: ((department as { type?: "academic" | "administrative" }).type) || "academic",
        tags: ((department as { tags?: string[] }).tags) || [],
      });
    } else {
      setFormData({
        name: "",
        code: "",
        description: "",
        type: "academic",
        tags: [],
      });
    }
  }, [department, open]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      if (!formData.name.trim() || !formData.code.trim()) {
        return;
      }
      if (department?.id) {
        // Update existing department
        await updateMutation.mutateAsync({
          id: department.id,
          data: {
            name: formData.name.trim(),
            code: formData.code.trim().toUpperCase(),
            description: formData.description?.trim() || undefined,
          },
        });
      } else {
        // Create new department.
        // CreateDepartmentDto whitelists name/code/description only; sending
        // type/tags trips forbidNonWhitelisted -> 400. No inputs render for
        // type/tags, so dropping them is safe (mirrors the update branch).
        await createMutation.mutateAsync({
          name: formData.name.trim(),
          code: formData.code.trim().toUpperCase(),
          description: formData.description?.trim() || undefined,
        });
      }
      onOpenChange(false);
    } catch {
      // useCreateDepartment / useUpdateDepartment onError already toasts the failure; keep the dialog open
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{department ? "Edit Department" : "Create Department"}</DialogTitle>
          <DialogDescription>
            {department
              ? "Update department information"
              : "Create a new department to organize your staff"}
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={(e) => { void handleSubmit(e); /* handleSubmit catches its own errors */ }}>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, py: 2 }}>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Label htmlFor="name">Department Name *</Label>
              <Input
                id="name"
                placeholder="e.g., Mathematics, Science, Administration"
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                required
              />
            </Box>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Label htmlFor="code">Department Code *</Label>
              <Input
                id="code"
                placeholder="e.g., MATH, SCI, ADMIN"
                value={formData.code}
                onChange={(e) => setFormData({ ...formData, code: e.target.value.toUpperCase() })}
                required
                maxLength={10}
              />
              <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
                Short code for the department (max 10 characters)
              </Box>
            </Box>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Label htmlFor="description">Description</Label>
              <Textarea
                id="description"
                placeholder="Optional description of the department's role and responsibilities"
                value={formData.description}
                onChange={(e) => setFormData({ ...formData, description: e.target.value })}
              />
            </Box>
          </Box>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={createMutation.isPending || updateMutation.isPending}>
              {(createMutation.isPending || updateMutation.isPending)
                ? (department ? "Updating..." : "Creating...")
                : (department ? "Update" : "Create")}{" "}
              Department
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
