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
import { USER_ROLES } from "@/lib/constants/roles";
import { Box } from "@mui/material";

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
    <Box component="form" onSubmit={(e) => { void form.handleSubmit(e); /* useValidatedForm.handleSubmit catches and toasts submit errors */ }} sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
        <Label htmlFor="full_name">Full name *</Label>
        <Input
          id="full_name"
          value={form.values.full_name || ""}
          onChange={(e) => form.handleChange("full_name", e.target.value)}
          aria-invalid={form.hasError("full_name")}
          placeholder="e.g., John Smith"
        />
        <FieldError error={form.getFieldError("full_name")} />
      </Box>

      <Box sx={{ display: 'grid', gridTemplateColumns: { sm: 'repeat(2, 1fr)' }, gap: 2 }}>
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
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
        </Box>

        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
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
        </Box>
      </Box>

      <Box sx={{ display: 'grid', gridTemplateColumns: { sm: 'repeat(2, 1fr)' }, gap: 2 }}>
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
          <Label htmlFor="department_id">Department *</Label>
          <Select
            value={form.values.department_id || ""}
            onValueChange={(value) => form.handleChange("department_id", value)}
          >
            <SelectTrigger
              id="department_id"
              aria-invalid={form.hasError("department_id")}
            >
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
        </Box>

        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
          <Label htmlFor="hire_date">Hire Date *</Label>
          <Input
            id="hire_date"
            type="date"
            value={
              form.values.hire_date instanceof Date
                ? form.values.hire_date.toISOString().split("T")[0]
                : ""
            }
            onChange={(e) =>
              form.handleChange("hire_date", new Date(e.target.value))
            }
            aria-invalid={form.hasError("hire_date")}
          />
          <FieldError error={form.getFieldError("hire_date")} />
        </Box>
      </Box>

      <Box sx={{ display: 'grid', gridTemplateColumns: { sm: 'repeat(2, 1fr)' }, gap: 2 }}>
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
          <Label htmlFor="date_of_birth">Date of Birth</Label>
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
        </Box>

        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
          <Label htmlFor="role">Role</Label>
          <Select
            value={form.values.role || ""}
            onValueChange={(value) => form.handleChange("role", value)}
          >
            <SelectTrigger id="role" aria-invalid={form.hasError("role")}>
              <SelectValue placeholder="Select role" />
            </SelectTrigger>
            <SelectContent>
              {USER_ROLES.map((role) => (
                <SelectItem key={role.value} value={role.value}>
                  {role.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <FieldError error={form.getFieldError("role")} />
        </Box>
      </Box>

      <Box sx={{ display: 'flex', gap: 1, justifyContent: 'flex-end', pt: 2 }}>
        <Button type="submit" disabled={form.isSubmitting}>
          {form.isSubmitting ? "Saving..." : submitLabel}
        </Button>
      </Box>
    </Box>
  );
}
