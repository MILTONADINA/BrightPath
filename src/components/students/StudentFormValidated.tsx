import { useValidatedForm, FieldError } from "@/hooks/useValidatedForm";
import { studentSchema, StudentFormData } from "@/lib/validations/student";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { GENDER_OPTIONS, GUARDIAN_RELATIONSHIPS } from "@/lib/constants/people";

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
    <form onSubmit={form.handleSubmit} className="space-y-4">
      <div className="space-y-2">
        <Label htmlFor="full_name">Full name *</Label>
        <Input
          id="full_name"
          value={form.values.full_name || ""}
          onChange={(e) => form.handleChange("full_name", e.target.value)}
          aria-invalid={form.hasError("full_name")}
          placeholder="e.g., John Doe"
        />
        <FieldError error={form.getFieldError("full_name")} />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="space-y-2">
          <Label htmlFor="email">Email</Label>
          <Input
            id="email"
            type="email"
            value={form.values.email || ""}
            onChange={(e) => form.handleChange("email", e.target.value)}
            aria-invalid={form.hasError("email")}
            placeholder="student@school.com"
          />
          <FieldError error={form.getFieldError("email")} />
        </div>

        <div className="space-y-2">
          <Label htmlFor="phone">Phone</Label>
          <Input
            id="phone"
            type="tel"
            value={form.values.phone || ""}
            onChange={(e) => form.handleChange("phone", e.target.value)}
            aria-invalid={form.hasError("phone")}
            placeholder="+254712345678"
          />
          <FieldError error={form.getFieldError("phone")} />
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="space-y-2">
          <Label htmlFor="date_of_birth">Date of Birth *</Label>
          <Input
            id="date_of_birth"
            type="date"
            value={
              form.values.date_of_birth instanceof Date
                ? form.values.date_of_birth.toISOString().split("T")[0]
                : ""
            }
            onChange={(e) =>
              form.handleChange("date_of_birth", new Date(e.target.value))
            }
            aria-invalid={form.hasError("date_of_birth")}
          />
          <FieldError error={form.getFieldError("date_of_birth")} />
        </div>

        <div className="space-y-2">
          <Label htmlFor="gender">Gender *</Label>
          <Select
            value={form.values.gender || ""}
            onValueChange={(value) => form.handleChange("gender", value)}
          >
            <SelectTrigger id="gender" aria-invalid={form.hasError("gender")}>
              <SelectValue placeholder="Select gender" />
            </SelectTrigger>
            <SelectContent>
              {GENDER_OPTIONS.map((option) => (
                <SelectItem key={option.value} value={option.value}>
                  {option.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <FieldError error={form.getFieldError("gender")} />
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="space-y-2">
          <Label htmlFor="admission_number">Admission Number *</Label>
          <Input
            id="admission_number"
            value={form.values.admission_number || ""}
            onChange={(e) =>
              form.handleChange(
                "admission_number",
                e.target.value.toUpperCase()
              )
            }
            aria-invalid={form.hasError("admission_number")}
            placeholder="ADM-2024-001"
          />
          <FieldError error={form.getFieldError("admission_number")} />
        </div>

        <div className="space-y-2">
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
        </div>
      </div>

      <div className="space-y-2">
        <h3 className="font-semibold">Guardian Information</h3>
      </div>

      <div className="space-y-2">
        <Label htmlFor="guardian_name">Guardian Name *</Label>
        <Input
          id="guardian_name"
          value={form.values.guardian_name || ""}
          onChange={(e) => form.handleChange("guardian_name", e.target.value)}
          aria-invalid={form.hasError("guardian_name")}
          placeholder="e.g., Jane Doe"
        />
        <FieldError error={form.getFieldError("guardian_name")} />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="space-y-2">
          <Label htmlFor="guardian_phone">Guardian Phone *</Label>
          <Input
            id="guardian_phone"
            type="tel"
            value={form.values.guardian_phone || ""}
            onChange={(e) =>
              form.handleChange("guardian_phone", e.target.value)
            }
            aria-invalid={form.hasError("guardian_phone")}
            placeholder="+254712345678"
          />
          <FieldError error={form.getFieldError("guardian_phone")} />
        </div>

        <div className="space-y-2">
          <Label htmlFor="guardian_email">Guardian Email</Label>
          <Input
            id="guardian_email"
            type="email"
            value={form.values.guardian_email || ""}
            onChange={(e) =>
              form.handleChange("guardian_email", e.target.value)
            }
            aria-invalid={form.hasError("guardian_email")}
            placeholder="guardian@email.com"
          />
          <FieldError error={form.getFieldError("guardian_email")} />
        </div>
      </div>

      <div className="space-y-2">
        <Label htmlFor="guardian_relationship">Relationship *</Label>
        <Select
          value={form.values.guardian_relationship || ""}
          onValueChange={(value) =>
            form.handleChange("guardian_relationship", value)
          }
        >
          <SelectTrigger
            id="guardian_relationship"
            aria-invalid={form.hasError("guardian_relationship")}
          >
            <SelectValue placeholder="Select relationship" />
          </SelectTrigger>
          <SelectContent>
            {GUARDIAN_RELATIONSHIPS.map((rel) => (
              <SelectItem key={rel.value} value={rel.value}>
                {rel.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <FieldError error={form.getFieldError("guardian_relationship")} />
      </div>

      <div className="space-y-2">
        <Label htmlFor="medical_info">Medical Information</Label>
        <Textarea
          id="medical_info"
          value={form.values.medical_info || ""}
          onChange={(e) => form.handleChange("medical_info", e.target.value)}
          aria-invalid={form.hasError("medical_info")}
          placeholder="Allergies, medical conditions, emergency contacts..."
          rows={3}
        />
        <FieldError error={form.getFieldError("medical_info")} />
      </div>

      <div className="flex gap-2 justify-end pt-4">
        <Button type="submit" disabled={form.isSubmitting}>
          {form.isSubmitting ? "Saving..." : submitLabel}
        </Button>
      </div>
    </form>
  );
}
