/**
 * ApplicationDialog — Create/edit university application dialog
 */

import React from "react";
import Box from "@mui/material/Box";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import type { Student } from "@/types/models";

export const COUNTRY_OPTIONS = [
  { value: "Kenya", label: "Kenya" },
  { value: "Uganda", label: "Uganda" },
  { value: "Tanzania", label: "Tanzania" },
  { value: "Rwanda", label: "Rwanda" },
  { value: "South Africa", label: "South Africa" },
  { value: "United Kingdom", label: "United Kingdom" },
  { value: "United States", label: "United States" },
  { value: "Canada", label: "Canada" },
  { value: "Australia", label: "Australia" },
  { value: "Germany", label: "Germany" },
];

export interface ApplicationFormData {
  studentId: string;
  universityName: string;
  country: string;
  applicationDate: string;
  programApplied: string;
  applicationRef: string;
}

export const EMPTY_APPLICATION_FORM = (dateStr: string): ApplicationFormData => ({
  studentId: "",
  universityName: "",
  country: "",
  applicationDate: dateStr,
  programApplied: "",
  applicationRef: "",
});

interface ApplicationDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  formData: ApplicationFormData;
  onFormChange: (data: ApplicationFormData) => void;
  onSubmit: () => void;
  isPending: boolean;
  students: Student[];
  studentsLoading: boolean;
}

const ApplicationDialog: React.FC<ApplicationDialogProps> = ({
  open,
  onOpenChange,
  formData,
  onFormChange,
  onSubmit,
  isPending,
  students,
  studentsLoading,
}) => {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent sx={{ maxWidth: "lg" }}>
        <DialogHeader>
          <DialogTitle>New University Application</DialogTitle>
          <DialogDescription>
            Record a new university application for a student
          </DialogDescription>
        </DialogHeader>
        <Box sx={{ display: "flex", flexDirection: "column", gap: 2 }}>
          <div>
            <Label>Student *</Label>
            <Select
              value={formData.studentId}
              onValueChange={(v) =>
                onFormChange({ ...formData, studentId: v })
              }
            >
              <SelectTrigger>
                <SelectValue placeholder="Select student" />
              </SelectTrigger>
              <SelectContent>
                {studentsLoading ? (
                  <SelectItem value="" disabled>
                    Loading...
                  </SelectItem>
                ) : students.length === 0 ? (
                  <SelectItem value="" disabled>
                    No students found
                  </SelectItem>
                ) : (
                  students.map((student) => (
                    <SelectItem key={student.id} value={student.id}>
                      {student.first_name} {student.last_name}
                    </SelectItem>
                  ))
                )}
              </SelectContent>
            </Select>
          </div>
          <div>
            <Label>University Name *</Label>
            <Input
              placeholder="e.g., University of Nairobi"
              value={formData.universityName}
              onChange={(e) =>
                onFormChange({ ...formData, universityName: e.target.value })
              }
            />
          </div>
          <Box
            sx={{
              display: "grid",
              gridTemplateColumns: "repeat(2, minmax(0, 1fr))",
              gap: 2,
            }}
          >
            <div>
              <Label>Country *</Label>
              <Select
                value={formData.country}
                onValueChange={(v) =>
                  onFormChange({ ...formData, country: v })
                }
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select country" />
                </SelectTrigger>
                <SelectContent>
                  {COUNTRY_OPTIONS.map((country) => (
                    <SelectItem key={country.value} value={country.value}>
                      {country.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>Application Date</Label>
              <Input
                type="date"
                value={formData.applicationDate}
                onChange={(e) =>
                  onFormChange({
                    ...formData,
                    applicationDate: e.target.value,
                  })
                }
              />
            </div>
          </Box>
          <div>
            <Label>Program Applied For *</Label>
            <Input
              placeholder="e.g., Bachelor of Science in Computer Science"
              value={formData.programApplied}
              onChange={(e) =>
                onFormChange({ ...formData, programApplied: e.target.value })
              }
            />
          </div>
          <div>
            <Label>Application Reference (optional)</Label>
            <Input
              placeholder="e.g., APP-2026-001234"
              value={formData.applicationRef}
              onChange={(e) =>
                onFormChange({ ...formData, applicationRef: e.target.value })
              }
            />
          </div>
        </Box>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button onClick={onSubmit} disabled={isPending}>
            {isPending ? "Saving..." : "Save Application"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export default ApplicationDialog;
