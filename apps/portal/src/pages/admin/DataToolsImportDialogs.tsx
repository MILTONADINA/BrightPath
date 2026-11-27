import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { ImportWizard } from "@/components/import/ImportWizard";
import type { ImportWizardProps } from "@/components/import/ImportWizard.types";
import Box from "@mui/material/Box";

interface StaffImportDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onImport: ImportWizardProps["onImport"];
  onComplete: () => void;
}

export function StaffImportDialog({ open, onOpenChange, onImport, onComplete }: StaffImportDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent sx={{ maxWidth: '4xl', maxHeight: '90vh', overflowY: 'auto' }}>
        <DialogHeader>
          <DialogTitle>Import Staff Members</DialogTitle>
          <DialogDescription>
            Upload a CSV or Excel file to bulk import staff members
          </DialogDescription>
        </DialogHeader>
        <ImportWizard
          title="Staff Import"
          description="Import multiple staff members at once"
          requiredFields={["full_name", "role"]}
          optionalFields={["email", "phone", "department_name", "hire_date"]}
          fieldAliases={{
            full_name: ["name", "full name", "staff name"],
            department_name: ["department", "dept", "department name", "departments"],
            hire_date: ["date hired", "employment date", "start date"],
            role: ["user role", "staff role", "position"],
            email: ["email address"],
          }}
          templateData={[
            {
              full_name: "John Doe",
              email: "john.doe@school.com",
              phone: "+254712345678",
              role: "teacher",
              department_name: "Mathematics",
              hire_date: "2024-01-15",
            },
          ]}
          dataCleaners={{
            email: (value) => typeof value === 'string' ? value.toLowerCase().trim() : value,
            role: (value) => typeof value === 'string' ? value.toLowerCase().trim() : value,
            department_name: (value) => typeof value === 'string' ? value.trim() : value,
          }}
          onImport={onImport}
          onComplete={onComplete}
        />
      </DialogContent>
    </Dialog>
  );
}

interface StudentsImportDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onImport: ImportWizardProps["onImport"];
  onComplete: () => void;
}

export function StudentsImportDialog({ open, onOpenChange, onImport, onComplete }: StudentsImportDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent sx={{ maxWidth: '4xl', maxHeight: '90vh', overflowY: 'auto' }}>
        <DialogHeader>
          <DialogTitle>Import Students</DialogTitle>
          <DialogDescription>
            Upload a CSV or Excel file to bulk import students
          </DialogDescription>
        </DialogHeader>
        <ImportWizard
          title="Students Import"
          description="Import multiple students at once"
          requiredFields={["admission_number", "full_name"]}
          optionalFields={["email", "phone", "date_of_birth", "gender", "admission_date", "guardian_name", "guardian_phone", "guardian_email", "guardian_relationship", "medical_info"]}
          fieldAliases={{
            full_name: ["name", "student name", "full name"],
            admission_number: ["admission number", "adm no", "student id", "student_id"],
            date_of_birth: ["dob", "birth date", "date of birth"],
            guardian_name: ["parent name", "guardian name"],
            guardian_phone: ["parent phone", "guardian phone"],
            guardian_email: ["parent email", "guardian email"],
            guardian_relationship: ["relationship", "relation"],
            medical_info: ["medical", "health info", "allergies"],
          }}
          templateData={[
            {
              admission_number: "ADM-2025-001",
              full_name: "John Doe",
              email: "john.doe@school.example",
              phone: "+254712345678",
              date_of_birth: "2010-03-15",
              gender: "male",
              admission_date: "2025-01-15",
              guardian_name: "Jane Doe",
              guardian_phone: "+254723456789",
              guardian_email: "jane.doe@school.example",
              guardian_relationship: "mother",
              medical_info: "No known allergies",
            },
          ]}
          dataCleaners={{
            email: (value) => typeof value === 'string' ? value.toLowerCase().trim() : value,
            guardian_email: (value) => typeof value === 'string' ? value.toLowerCase().trim() : value,
            gender: (value) => typeof value === 'string' ? value.toLowerCase().trim() : value,
          }}
          onImport={onImport}
          onComplete={onComplete}
        />
      </DialogContent>
    </Dialog>
  );
}

interface PlaceholderImportDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  importType: string;
}

export function PlaceholderImportDialog({ open, onOpenChange, importType }: PlaceholderImportDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Import {importType}</DialogTitle>
          <DialogDescription>
            This import wizard is being configured. For now, please use the dedicated pages:
          </DialogDescription>
        </DialogHeader>
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
          <Box component="p" sx={{ fontSize: '0.875rem' }}>
            • Classes: Go to <strong>Academic Structure</strong> page
          </Box>
          <Box component="p" sx={{ fontSize: '0.875rem' }}>
            • Fees: Go to <strong>Finance</strong> section
          </Box>
        </Box>
        <Button onClick={() => onOpenChange(false)}>
          Got it
        </Button>
      </DialogContent>
    </Dialog>
  );
}
