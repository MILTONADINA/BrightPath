import { useValidatedForm, FieldError } from "@/hooks/useValidatedForm";
import { staffSchema, StaffFormData } from "@/lib/validations/staff";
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

interface StaffFormValidatedProps {
  onSubmit: (data: StaffFormData) => Promise<void>;
  initialValues?: Partial<StaffFormData>;
  submitLabel?: string;
  departments: Array<{ id: string; name: string }>;
}

export function StaffFormValidated({
  onSubmit,
  initialValues,
  submitLabel = "Add Staff",
  departments,
}: StaffFormValidatedProps) {
  const form = useValidatedForm({
    schema: staffSchema,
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
          placeholder="e.g., John Smith"
        />
        <FieldError error={form.getFieldError("full_name")} />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="space-y-2">
          <Label htmlFor="email">Email *</Label>
          <Input
            id="email"
            type="email"
            value={form.values.email || ""}
            onChange={(e) => form.handleChange("email", e.target.value)}
            aria-invalid={form.hasError("email")}
            placeholder="staff@school.com"
          />
          <FieldError error={form.getFieldError("email")} />
        </div>

        <div className="space-y-2">
          <Label htmlFor="phone">Phone *</Label>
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
          <Label htmlFor="department_id">Department *</Label>
          <Select
            value={form.values.department_id || ""}
            onValueChange={(value) => form.handleChange("department_id", value)}
          >
            <SelectTrigger id="department_id" aria-invalid={form.hasError("department_id")}>
              <SelectValue placeholder="Select department" />
            </SelectTrigger>
            <SelectContent>
              {departments.map((dept) => (
                <SelectItem key={dept.id} value={dept.id}>
                  {dept.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <FieldError error={form.getFieldError("department_id")} />
        </div>

        <div className="space-y-2">
          <Label htmlFor="hire_date">Hire Date *</Label>
          <Input
            id="hire_date"
            type="date"
            value={form.values.hire_date instanceof Date
              ? form.values.hire_date.toISOString().split('T')[0]
              : ""
            }
            onChange={(e) => form.handleChange("hire_date", new Date(e.target.value))}
            aria-invalid={form.hasError("hire_date")}
          />
          <FieldError error={form.getFieldError("hire_date")} />
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="space-y-2">
          <Label htmlFor="date_of_birth">Date of Birth</Label>
          <Input
            id="date_of_birth"
            type="date"
            value={form.values.date_of_birth instanceof Date
              ? form.values.date_of_birth.toISOString().split('T')[0]
              : ""
            }
            onChange={(e) => form.handleChange("date_of_birth", new Date(e.target.value))}
            aria-invalid={form.hasError("date_of_birth")}
          />
          <FieldError error={form.getFieldError("date_of_birth")} />
        </div>

        <div className="space-y-2">
          <Label htmlFor="role">Role</Label>
          <Select
            value={form.values.role || ""}
            onValueChange={(value) => form.handleChange("role", value)}
          >
            <SelectTrigger id="role" aria-invalid={form.hasError("role")}>
              <SelectValue placeholder="Select role" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="teacher">Teacher</SelectItem>
              <SelectItem value="hod">Head of Department</SelectItem>
              <SelectItem value="admin">Administrator</SelectItem>
              <SelectItem value="principal">Principal</SelectItem>
              <SelectItem value="finance_officer">Finance Officer</SelectItem>
              <SelectItem value="exam_officer">Exam Officer</SelectItem>
            </SelectContent>
          </Select>
          <FieldError error={form.getFieldError("role")} />
        </div>
      </div>

      <div className="flex gap-2 justify-end pt-4">
        <Button type="submit" disabled={form.isSubmitting}>
          {form.isSubmitting ? "Saving..." : submitLabel}
        </Button>
      </div>
    </form>
  );
}
