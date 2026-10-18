import Box from "@mui/material/Box";
import { useValidatedForm, FieldError } from "@/hooks/useValidatedForm";
import { studentSchema, StudentFormData } from "@/lib/validations/student";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";

import { StudentPersonalInfoSection } from "./StudentPersonalInfoSection";
import { StudentGuardianSection } from "./StudentGuardianSection";
import { StudentMedicalSection } from "./StudentMedicalSection";

interface StudentFormValidatedProps {
  onSubmit: (data: StudentFormData) => Promise<void>;
  initialValues?: Partial<StudentFormData>;
  submitLabel?: string;
}

export function StudentFormValidated({
  onSubmit,
  initialValues,
  submitLabel = "Add Student",
}: StudentFormValidatedProps) {
  const form = useValidatedForm({
    schema: studentSchema,
    onSubmit,
    initialValues,
  });

  return (
    <Box component="form" onSubmit={(e) => { void form.handleSubmit(e); /* void: useValidatedForm.handleSubmit catches and toasts its own errors */ }} sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      {/* === Personal Information === */}
      <StudentPersonalInfoSection
        values={form.values}
        handleChange={form.handleChange}
        hasError={form.hasError}
        getFieldError={form.getFieldError}
      />

      <Separator />

      {/* === Admission Details === */}
      <Box>
        <Box component="h3" sx={{ fontWeight: 600, fontSize: '1.125rem', mb: 2 }}>Admission Details</Box>
        <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { sm: 'repeat(2, 1fr)' } }}>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            <Label htmlFor="admission_number">Admission Number *</Label>
            <Input
              id="admission_number"
              value={form.values.admission_number || ""}
              onChange={(e) =>
                form.handleChange("admission_number", e.target.value.toUpperCase())
              }
              aria-invalid={form.hasError("admission_number")}
              placeholder="ADM-2024-001"
            />
            <FieldError error={form.getFieldError("admission_number")} />
          </Box>

          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            <Label htmlFor="admission_date">Admission Date *</Label>
            <Input
              id="admission_date"
              type="date"
              value={
                form.values.admission_date instanceof Date
                  ? form.values.admission_date.toISOString().split("T")[0]
                  : ""
              }
              onChange={(e) =>
                form.handleChange("admission_date", new Date(e.target.value))
              }
              aria-invalid={form.hasError("admission_date")}
            />
            <FieldError error={form.getFieldError("admission_date")} />
          </Box>
        </Box>
      </Box>

      <Separator />

      {/* === Guardian Information === */}
      <StudentGuardianSection
        values={form.values}
        handleChange={form.handleChange}
        hasError={form.hasError}
        getFieldError={form.getFieldError}
      />

      <Separator />

      {/* === Medical Information === */}
      <StudentMedicalSection
        values={form.values}
        handleChange={form.handleChange}
        hasError={form.hasError}
        getFieldError={form.getFieldError}
      />

      <Box sx={{ display: 'flex', gap: 1, justifyContent: 'flex-end', pt: 2 }}>
        <Button type="submit" disabled={form.isSubmitting}>
          {form.isSubmitting ? "Saving..." : submitLabel}
        </Button>
      </Box>
    </Box>
  );
}
