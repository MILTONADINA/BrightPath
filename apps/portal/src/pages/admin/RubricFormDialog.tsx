import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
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
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import Box from "@mui/material/Box";

interface RubricFormData {
  name: string;
  description: string;
  max_points: number;
  is_template: boolean;
}

interface RubricFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  formData: RubricFormData;
  setFormData: (data: RubricFormData) => void;
  editRubricId: string | null;
  onSubmit: () => void;
  isPending: boolean;
  onClose: () => void;
}

export function RubricFormDialog({
  open,
  onOpenChange,
  formData,
  setFormData,
  editRubricId,
  onSubmit,
  isPending,
  onClose,
}: RubricFormDialogProps) {
  return (
    <Dialog open={open} onOpenChange={(openState) => {
      onOpenChange(openState);
      if (!openState) { onClose(); }
    }}>
      <DialogContent sx={{ maxWidth: { sm: '500px' } }}>
        <DialogHeader>
          <DialogTitle>{editRubricId ? "Edit Rubric" : "Create Rubric"}</DialogTitle>
          <DialogDescription>
            {editRubricId ? "Update the rubric details below." : "Create a new grading rubric. You can add criteria after creation."}
          </DialogDescription>
        </DialogHeader>
        <Box sx={{ display: 'grid', gap: 2, py: 2 }}>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            <Label htmlFor="name">Rubric Name *</Label>
            <Input
              id="name"
              placeholder="e.g., Essay Writing Rubric"
              value={formData.name}
              onChange={(e) => setFormData({ ...formData, name: e.target.value })}
            />
          </Box>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            <Label htmlFor="description">Description</Label>
            <Textarea
              id="description"
              placeholder="What does this rubric assess?"
              value={formData.description}
              onChange={(e) => setFormData({ ...formData, description: e.target.value })}
            />
          </Box>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            <Label htmlFor="maxPoints">Maximum Points</Label>
            <Input
              id="maxPoints"
              type="number"
              min={1}
              max={1000}
              value={formData.max_points}
              onChange={(e) =>
                setFormData({ ...formData, max_points: parseInt(e.target.value) || 100 })
              }
            />
          </Box>
          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.25 }}>
              <Label>Save as Template</Label>
              <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                Templates can be reused across courses
              </Box>
            </Box>
            <Switch
              checked={formData.is_template}
              onCheckedChange={(checked) =>
                setFormData({ ...formData, is_template: checked })
              }
            />
          </Box>
        </Box>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button onClick={onSubmit} disabled={isPending}>
            {isPending ? "Saving..." : editRubricId ? "Save Changes" : "Create Rubric"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

interface DeleteRubricDialogProps {
  deleteRubricId: string | null;
  onClose: () => void;
  onDelete: () => void;
}

export function DeleteRubricDialog({
  deleteRubricId,
  onClose,
  onDelete,
}: DeleteRubricDialogProps) {
  return (
    <AlertDialog open={!!deleteRubricId} onOpenChange={onClose}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Delete Rubric?</AlertDialogTitle>
          <AlertDialogDescription>
            This action cannot be undone. This will permanently delete the rubric
            and all its criteria.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Cancel</AlertDialogCancel>
          <AlertDialogAction
            sx={{ bgcolor: 'error.main', color: 'error.contrastText', '&:hover': { bgcolor: 'error.dark' } }}
            onClick={onDelete}
          >
            Delete
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
