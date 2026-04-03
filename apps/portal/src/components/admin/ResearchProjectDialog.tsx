/**
 * Research Project Create/Edit Dialog
 * Extracted from ResearchProjects page for component size management
 */

import { useCallback } from "react";
import Box from "@mui/material/Box";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";

export interface ResearchProjectFormData {
  title: string;
  abstract: string;
  research_type: string;
  student_program_enrollment_id: string;
  supervisor_id: string;
  co_supervisor_id: string;
  status: string;
  proposal_date: string;
  keywords: string;
}

interface StaffItem { id: string; profiles?: { full_name: string } }

interface EnrollmentItem {
  id: string;
  registration_number: string;
  students?: { profiles?: { full_name: string } };
  programs?: { program_name: string };
}

const researchTypes = [
  { value: "thesis", label: "Thesis" }, { value: "dissertation", label: "Dissertation" },
  { value: "project", label: "Research Project" }, { value: "capstone", label: "Capstone" },
];

const statusOptions = [
  { value: "proposal", label: "Proposal" }, { value: "ongoing", label: "Ongoing" },
  { value: "submitted", label: "Submitted" }, { value: "under_review", label: "Under Review" },
  { value: "corrections", label: "Corrections" }, { value: "approved", label: "Approved" },
  { value: "published", label: "Published" },
];

export const INITIAL_FORM_DATA: ResearchProjectFormData = {
  title: "", abstract: "", research_type: "", student_program_enrollment_id: "",
  supervisor_id: "", co_supervisor_id: "", status: "proposal", proposal_date: "", keywords: "",
};

interface ResearchProjectDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  formData: ResearchProjectFormData;
  setFormData: (data: ResearchProjectFormData) => void;
  isEditing: boolean;
  onSave: (data: ResearchProjectFormData) => void;
  isSaving: boolean;
  staffList?: StaffItem[];
  enrollments?: EnrollmentItem[];
}

export function ResearchProjectDialog({
  open,
  onOpenChange,
  formData,
  setFormData,
  isEditing,
  onSave,
  isSaving,
  staffList,
  enrollments,
}: ResearchProjectDialogProps) {
  const updateField = useCallback(
    (field: keyof ResearchProjectFormData, value: string) => {
      setFormData({ ...formData, [field]: value });
    },
    [formData, setFormData]
  );

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent sx={{ maxWidth: 'lg', maxHeight: '90vh', overflowY: 'auto' }}>
        <DialogHeader>
          <DialogTitle>
            {isEditing ? "Edit Research Project" : "Add Research Project"}
          </DialogTitle>
          <DialogDescription>
            {isEditing
              ? "Update the project details"
              : "Add a new research project"}
          </DialogDescription>
        </DialogHeader>
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, py: 2 }}>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            <Label htmlFor="title">Title *</Label>
            <Input
              id="title"
              placeholder="Research project title"
              value={formData.title}
              onChange={(e) => updateField("title", e.target.value)}
            />
          </Box>

          <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 2 }}>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Label htmlFor="research_type">Type *</Label>
              <Select
                value={formData.research_type}
                onValueChange={(value) => updateField("research_type", value)}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select type" />
                </SelectTrigger>
                <SelectContent>
                  {researchTypes.map((type) => (
                    <SelectItem key={type.value} value={type.value}>
                      {type.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Box>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Label htmlFor="status">Status</Label>
              <Select
                value={formData.status}
                onValueChange={(value) => updateField("status", value)}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {statusOptions.map((status) => (
                    <SelectItem key={status.value} value={status.value}>
                      {status.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Box>
          </Box>

          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            <Label htmlFor="student">Student *</Label>
            <Select
              value={formData.student_program_enrollment_id}
              onValueChange={(value) =>
                updateField("student_program_enrollment_id", value)
              }
            >
              <SelectTrigger>
                <SelectValue placeholder="Select student" />
              </SelectTrigger>
              <SelectContent>
                {enrollments?.map((enrollment) => (
                  <SelectItem key={enrollment.id} value={enrollment.id}>
                    {enrollment.students?.profiles?.full_name || enrollment.registration_number} —{" "}
                    {enrollment.programs?.program_name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Box>

          <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 2 }}>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Label htmlFor="supervisor">Supervisor *</Label>
              <Select
                value={formData.supervisor_id}
                onValueChange={(value) => updateField("supervisor_id", value)}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select supervisor" />
                </SelectTrigger>
                <SelectContent>
                  {staffList?.map((staff) => (
                    <SelectItem key={staff.id} value={staff.id}>
                      {staff.profiles?.full_name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Box>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Label htmlFor="co_supervisor">Co-Supervisor</Label>
              <Select
                value={formData.co_supervisor_id}
                onValueChange={(value) => updateField("co_supervisor_id", value)}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Optional" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="">None</SelectItem>
                  {staffList?.map((staff) => (
                    <SelectItem key={staff.id} value={staff.id}>
                      {staff.profiles?.full_name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Box>
          </Box>

          <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 2 }}>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Label htmlFor="proposal_date">Proposal Date</Label>
              <Input
                id="proposal_date"
                type="date"
                value={formData.proposal_date}
                onChange={(e) => updateField("proposal_date", e.target.value)}
              />
            </Box>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Label htmlFor="keywords">Keywords</Label>
              <Input
                id="keywords"
                placeholder="AI, Machine Learning, ..."
                value={formData.keywords}
                onChange={(e) => updateField("keywords", e.target.value)}
              />
            </Box>
          </Box>

          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            <Label htmlFor="abstract">Abstract</Label>
            <Textarea
              id="abstract"
              placeholder="Research abstract..."
              value={formData.abstract}
              onChange={(e) => updateField("abstract", e.target.value)}
              rows={4}
            />
          </Box>
        </Box>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button
            onClick={() => onSave(formData)}
            disabled={
              !formData.title ||
              !formData.research_type ||
              !formData.student_program_enrollment_id ||
              !formData.supervisor_id ||
              isSaving
            }
          >
            {isSaving
              ? "Saving..."
              : isEditing
              ? "Update"
              : "Create"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

interface DeleteConfirmDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onConfirm: () => void;
}

export function DeleteResearchProjectDialog({
  open,
  onOpenChange,
  onConfirm,
}: DeleteConfirmDialogProps) {
  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Delete Research Project</AlertDialogTitle>
          <AlertDialogDescription>
            Are you sure you want to delete this research project? This action cannot be undone.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Cancel</AlertDialogCancel>
          <AlertDialogAction
            sx={{ bgcolor: 'error.main', color: 'error.contrastText', '&:hover': { bgcolor: 'error.dark' } }}
            onClick={onConfirm}
          >
            Delete
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
