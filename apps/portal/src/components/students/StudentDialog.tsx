import { useEffect, useState } from "react";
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { useCreateStudent } from "@/hooks/useStudents";
import { useTenantConfig } from "@/hooks/useTenantConfig";
import { toCreateStudentInput } from "@/lib/api/students/create-input";
import { tenantToday } from "@/lib/date/tenant-day";
import { prodConsole } from "@/lib/production-logger";
import { OfflineFormBoundary } from "@/components/offline/OfflineFormBoundary";

interface AddStudentDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

const studentDefaults = (admissionDate = "") => ({
  full_name: "", email: "", phone: "", date_of_birth: "",
  gender: "male" as "male" | "female" | "other", admission_number: "",
  admission_date: admissionDate, guardian_name: "", guardian_phone: "",
  guardian_email: "", guardian_relationship: "Parent", medical_info: "",
});

export function AddStudentDialog({ open, onOpenChange }: AddStudentDialogProps) {
  const createMutation = useCreateStudent();
  const { locale, isLoading: isTenantConfigLoading } = useTenantConfig();

  const [formData, setFormData] = useState(() => studentDefaults(
    isTenantConfigLoading ? "" : tenantToday(locale.timezone),
  ));

  useEffect(() => {
    // `students.enrollment_date` is @db.Date: seed only after the tenant zone
    // is known, never from UTC/device calendar state (INV-TIME-001).
    if (!isTenantConfigLoading) {
      setFormData((current) => current.admission_date
        ? current
        : { ...current, admission_date: tenantToday(locale.timezone) });
    }
  }, [isTenantConfigLoading, locale.timezone]);

  const handleSubmit = async (e: React.FormEvent) => {
    try {
      e.preventDefault();

      // Map the UI form shape to the exact CreateStudentDto whitelist. Sending
      // raw form keys (full_name, admission_date, guardian_name, medical_info)
      // is rejected by the backend (forbidNonWhitelisted) — translate them here.
      await createMutation.mutateAsync(toCreateStudentInput(formData));

      // Reset form and close dialog
      setFormData(studentDefaults(
        isTenantConfigLoading ? "" : tenantToday(locale.timezone),
      ));
      onOpenChange(false);
    } catch (error: unknown) {
      // useCreateStudent.onError already toasts; log for diagnostics.
      prodConsole.error("[StudentDialog] Submit failed:", error);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent sx={{ width: 'calc(100%-2rem)', maxWidth: '2xl', maxHeight: '90vh', overflowY: 'auto' }}>
        <DialogHeader>
          <DialogTitle sx={{ fontSize: { sm: '1.25rem' }, fontWeight: 700 }}>Add New Student</DialogTitle>
          <DialogDescription sx={{ fontSize: { sm: '0.875rem' } }}>
            Enter the student's information. All fields marked with * are required.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={(e) => { void handleSubmit(e); }}>
          <Box sx={{ display: { xs: 'flex', sm: 'flex' }, flexDirection: { xs: 'column', sm: 'column' }, gap: { xs: 2.5, sm: 2.5 }, py: { xs: 2.5, sm: 2 } }}>
            {/* Student Information */}
            <Box sx={{ display: { xs: 'flex', sm: 'flex' }, flexDirection: { xs: 'column', sm: 'column' }, gap: { xs: 2, sm: 1.5 } }}>
              <Box component="h3" sx={{ fontWeight: 600, fontSize: { sm: '1rem' } }}>Student Information</Box>
              <Box sx={{ display: 'grid', gridTemplateColumns: { sm: 'repeat(2, 1fr)' }, gap: { xs: 2, sm: 2 } }}>
                <Box sx={{ display: { xs: 'flex', sm: 'flex' }, flexDirection: { xs: 'column', sm: 'column' }, gap: { xs: 1, sm: 1 } }}>
                  <Label htmlFor="full_name" sx={{ fontSize: { sm: '0.875rem' } }}>Full Name *</Label>
                  <Input
                    id="full_name"
                    value={formData.full_name}
                    onChange={(e) => setFormData({ ...formData, full_name: e.target.value })}
                    required
                  />
                </Box>
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                  <Label htmlFor="admission_number">Admission Number *</Label>
                  <Input
                    id="admission_number"
                    value={formData.admission_number}
                    onChange={(e) => setFormData({ ...formData, admission_number: e.target.value })}
                    required
                  />
                </Box>
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                  <Label htmlFor="email">Email *</Label>
                  <Input
                    id="email"
                    type="email"
                    value={formData.email}
                    onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                    required
                  />
                </Box>
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                  <Label htmlFor="phone">Phone</Label>
                  <Input
                    id="phone"
                    value={formData.phone}
                    onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                  />
                </Box>
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                  <Label htmlFor="date_of_birth">Date of Birth *</Label>
                  <Input
                    id="date_of_birth"
                    type="date"
                    value={formData.date_of_birth}
                    onChange={(e) => setFormData({ ...formData, date_of_birth: e.target.value })}
                    required
                  />
                </Box>
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                  <Label htmlFor="gender">Gender *</Label>
                  <Select
                    value={formData.gender}
                    onValueChange={(value) => {
                      if (value === "male" || value === "female" || value === "other") {
                        setFormData({ ...formData, gender: value });
                      }
                    }}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="male">Male</SelectItem>
                      <SelectItem value="female">Female</SelectItem>
                      <SelectItem value="other">Other</SelectItem>
                    </SelectContent>
                  </Select>
                </Box>
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                  <Label htmlFor="admission_date">Admission Date</Label>
                  <Input
                    id="admission_date"
                    type="date"
                    value={formData.admission_date}
                    onChange={(e) => setFormData({ ...formData, admission_date: e.target.value })}
                  />
                </Box>
              </Box>
            </Box>

            {/* Guardian Information */}
            <Box sx={{ display: { xs: 'flex', sm: 'flex' }, flexDirection: { xs: 'column', sm: 'column' }, gap: { xs: 2, sm: 1.5 } }}>
              <Box component="h3" sx={{ fontWeight: 600, fontSize: { sm: '1rem' } }}>Guardian Information</Box>
              <Box sx={{ display: 'grid', gridTemplateColumns: { sm: 'repeat(2, 1fr)' }, gap: { xs: 2, sm: 2 } }}>
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                  <Label htmlFor="guardian_name">Guardian Name</Label>
                  <Input
                    id="guardian_name"
                    value={formData.guardian_name}
                    onChange={(e) => setFormData({ ...formData, guardian_name: e.target.value })}
                  />
                </Box>
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                  <Label htmlFor="guardian_phone">Guardian Phone</Label>
                  <Input
                    id="guardian_phone"
                    value={formData.guardian_phone}
                    onChange={(e) => setFormData({ ...formData, guardian_phone: e.target.value })}
                  />
                </Box>
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                  <Label htmlFor="guardian_email">Guardian Email</Label>
                  <Input
                    id="guardian_email"
                    type="email"
                    value={formData.guardian_email}
                    onChange={(e) => setFormData({ ...formData, guardian_email: e.target.value })}
                  />
                </Box>
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                  <Label htmlFor="guardian_relationship">Relationship</Label>
                  <Select
                    value={formData.guardian_relationship}
                    onValueChange={(value) =>
                      setFormData({ ...formData, guardian_relationship: value })
                    }
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="Parent">Parent</SelectItem>
                      <SelectItem value="Father">Father</SelectItem>
                      <SelectItem value="Mother">Mother</SelectItem>
                      <SelectItem value="Guardian">Guardian</SelectItem>
                      <SelectItem value="Other">Other</SelectItem>
                    </SelectContent>
                  </Select>
                </Box>
              </Box>
            </Box>

            {/* Medical Information */}
            <Box sx={{ display: { xs: 'flex', sm: 'flex' }, flexDirection: { xs: 'column', sm: 'column' }, gap: { xs: 1, sm: 1 } }}>
              <Label htmlFor="medical_info" sx={{ fontSize: { sm: '0.875rem' } }}>Medical Information</Label>
              <Textarea
                id="medical_info"
                placeholder="Any medical conditions, allergies, or special needs..."
                value={formData.medical_info}
                onChange={(e) => setFormData({ ...formData, medical_info: e.target.value })}
              />
            </Box>
          </Box>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              sx={{ minHeight: { sm: '40px' }, fontSize: { sm: '0.875rem' }, width: { sm: 'auto' }, touchAction: 'manipulation' }}
            >
              Cancel
            </Button>
            <OfflineFormBoundary workflowId="students.create" dataClass="learner_record"><Button
              type="submit"
              disabled={createMutation.isPending}
              sx={{ minHeight: { sm: '40px' }, fontSize: { sm: '0.875rem' }, width: { sm: 'auto' }, touchAction: 'manipulation' }}
            >
              {createMutation.isPending ? "Creating..." : "Create Student"}
            </Button></OfflineFormBoundary>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
