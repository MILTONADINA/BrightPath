import Box from "@mui/material/Box";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { Class } from "@/hooks/useClasses";

interface ClassSectionsDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  editingClass: Class | null;
  formData: {
    name: string;
    capacity: number;
    academic_year_id: string;
    grade_level_id: string;
    room_number: string;
    class_teacher_id: string;
  };
  setFormData: (data: ClassSectionsDialogProps["formData"]) => void;
  gradeLevels: Array<{ id: string; name: string }> | undefined;
  staff: Array<{ id: string; users?: { profiles?: { full_name?: string } } }> | undefined;
  academicYears: Array<{ id: string; name: string }> | undefined;
  isCreating: boolean;
  isUpdating: boolean;
  onSubmit: (e: React.FormEvent) => void;
}

export function ClassSectionsDialog({
  open,
  onOpenChange,
  editingClass,
  formData,
  setFormData,
  gradeLevels,
  staff,
  academicYears,
  isCreating,
  isUpdating,
  onSubmit,
}: ClassSectionsDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>
            {editingClass ? "Edit Class" : "Add Class"}
          </DialogTitle>
          <DialogDescription>
            {editingClass ? "Update the class details" : "Create a new class"}
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={onSubmit}>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, py: 2 }}>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Label htmlFor="name">Class Name *</Label>
              <Input
                id="name"
                placeholder="e.g., Form 1 East"
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                required
              />
            </Box>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Label htmlFor="grade_level_id">Grade Level</Label>
              <Select value={formData.grade_level_id} onValueChange={(value) => setFormData({ ...formData, grade_level_id: value })}>
                <SelectTrigger><SelectValue placeholder="Select grade level" /></SelectTrigger>
                <SelectContent>
                  {gradeLevels?.map((gl) => (
                    <SelectItem key={gl.id} value={gl.id}>{gl.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Box>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Label htmlFor="capacity">Capacity</Label>
              <Input id="capacity" type="number" min="1" max="200" value={formData.capacity} onChange={(e) => setFormData({ ...formData, capacity: parseInt(e.target.value) })} />
            </Box>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Label htmlFor="class_teacher_id">Class Teacher</Label>
              <Select value={formData.class_teacher_id || "none"} onValueChange={(value) => setFormData({ ...formData, class_teacher_id: value === "none" ? "" : value })}>
                <SelectTrigger><SelectValue placeholder="Select class teacher" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">None</SelectItem>
                  {staff?.map((teacher) => (
                    <SelectItem key={teacher.id} value={teacher.id}>
                      {teacher.users?.profiles?.full_name || "Unknown Teacher"}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Box>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Label htmlFor="academic_year_id">Academic Year (Optional)</Label>
              <Select value={formData.academic_year_id || "none"} onValueChange={(value) => setFormData({ ...formData, academic_year_id: value === "none" ? "" : value })}>
                <SelectTrigger><SelectValue placeholder="Select academic year (optional)" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">None</SelectItem>
                  {academicYears?.map((year) => (
                    <SelectItem key={year.id} value={year.id}>{year.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Box>
          </Box>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
            <Button type="submit" disabled={isCreating || isUpdating}>
              {editingClass ? "Update" : "Create"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
