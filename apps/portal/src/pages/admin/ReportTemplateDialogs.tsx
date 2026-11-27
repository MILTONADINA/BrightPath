import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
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
import Box from "@mui/material/Box";

const reportTypes: ReadonlyArray<{
  id: ReportFormData["report_type"];
  label: string;
}> = [
  { id: "finance", label: "Finance" },
  { id: "academic", label: "Academic" },
  { id: "attendance", label: "Attendance" },
  { id: "enrollment", label: "Enrollment" },
  { id: "custom", label: "Custom" },
];

interface ReportFormData {
  name: string;
  description: string;
  report_type: "finance" | "academic" | "attendance" | "enrollment" | "custom";
  is_public: boolean;
}

interface CreateReportTemplateDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  formData: ReportFormData;
  setFormData: (data: ReportFormData) => void;
  onSubmit: () => void;
  isCreating: boolean;
}

export function CreateReportTemplateDialog({
  open,
  onOpenChange,
  formData,
  setFormData,
  onSubmit,
  isCreating,
}: CreateReportTemplateDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent sx={{ maxWidth: { sm: '500px' } }}>
        <DialogHeader>
          <DialogTitle>Create Report Template</DialogTitle>
          <DialogDescription>
            Create a new reusable report configuration
          </DialogDescription>
        </DialogHeader>
        <Box sx={{ display: 'grid', gap: 2, py: 2 }}>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            <Label htmlFor="name">Template Name *</Label>
            <Input
              id="name"
              placeholder="e.g., Monthly Finance Summary"
              value={formData.name}
              onChange={(e) => setFormData({ ...formData, name: e.target.value })}
            />
          </Box>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            <Label htmlFor="description">Description</Label>
            <Textarea
              id="description"
              placeholder="Describe what this report shows"
              value={formData.description}
              onChange={(e) => setFormData({ ...formData, description: e.target.value })}
            />
          </Box>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            <Label htmlFor="type">Report Type</Label>
            <Select
              value={formData.report_type}
              onValueChange={(value) => {
                const reportType = reportTypes.find((type) => type.id === value);
                if (reportType) {
                  setFormData({ ...formData, report_type: reportType.id });
                }
              }}
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {reportTypes.map((type) => (
                  <SelectItem key={type.id} value={type.id}>
                    {type.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Box>
          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.25 }}>
              <Label htmlFor="public">Public Template</Label>
              <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                Share this template across your organization
              </Box>
            </Box>
            <Switch
              id="public"
              checked={formData.is_public}
              onCheckedChange={(checked) =>
                setFormData({ ...formData, is_public: checked })
              }
            />
          </Box>
        </Box>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button onClick={onSubmit} disabled={isCreating}>
            {isCreating ? "Creating..." : "Create Template"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

interface DeleteReportTemplateDialogProps {
  deleteTemplateId: string | null;
  onClose: () => void;
  onDelete: () => void;
}

export function DeleteReportTemplateDialog({
  deleteTemplateId,
  onClose,
  onDelete,
}: DeleteReportTemplateDialogProps) {
  return (
    <AlertDialog open={!!deleteTemplateId} onOpenChange={onClose}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Delete Template?</AlertDialogTitle>
          <AlertDialogDescription>
            This action cannot be undone. This will permanently delete the
            report template.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Cancel</AlertDialogCancel>
          <AlertDialogAction
            color="error"
            onClick={onDelete}
          >
            Delete
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
