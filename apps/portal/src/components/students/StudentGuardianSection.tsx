import Box from "@mui/material/Box";
import { FieldError } from "@/hooks/useValidatedForm";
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
import { GUARDIAN_RELATIONSHIPS } from "@/lib/validations/student";
import { GUARDIAN_TITLES } from "@/lib/constants/people";
import type { StudentFormData } from "@/lib/validations/student";

interface StudentGuardianSectionProps {
  values: Record<string, unknown>;
  handleChange: (field: keyof StudentFormData, value: StudentFormData[keyof StudentFormData]) => void;
  hasError: (field: keyof StudentFormData) => boolean;
  getFieldError: (field: keyof StudentFormData) => string | undefined;
}

export function StudentGuardianSection({ values, handleChange, hasError, getFieldError }: StudentGuardianSectionProps) {
  return (
    <Box>
      <Box component="h3" sx={{ fontWeight: 600, fontSize: '1.125rem', mb: 2 }}>Guardian Information</Box>
      <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { sm: 'repeat(4, 1fr)' } }}>
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
          <Label htmlFor="guardian_title">Title</Label>
          <Select
            value={(values.guardian_title as string) || ""}
            onValueChange={(value) => handleChange("guardian_title", value)}
          >
            <SelectTrigger id="guardian_title">
              <SelectValue placeholder="Title" />
            </SelectTrigger>
            <SelectContent>
              {GUARDIAN_TITLES.map((option) => (
                <SelectItem key={option.value} value={option.value}>
                  {option.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Box>

        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1, gridColumn: { sm: 'span 1' } }}>
          <Label htmlFor="guardian_first_name">First Name *</Label>
          <Input
            id="guardian_first_name"
            value={(values.guardian_first_name as string) || ""}
            onChange={(e) => handleChange("guardian_first_name", e.target.value)}
            aria-invalid={hasError("guardian_first_name")}
            placeholder="Jane"
          />
          <FieldError error={getFieldError("guardian_first_name")} />
        </Box>

        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1, gridColumn: { sm: 'span 2' } }}>
          <Label htmlFor="guardian_last_name">Last Name *</Label>
          <Input
            id="guardian_last_name"
            value={(values.guardian_last_name as string) || ""}
            onChange={(e) => handleChange("guardian_last_name", e.target.value)}
            aria-invalid={hasError("guardian_last_name")}
            placeholder="Doe"
          />
          <FieldError error={getFieldError("guardian_last_name")} />
        </Box>
      </Box>

      <Box sx={{ display: 'grid', gap: 2, mt: 2, gridTemplateColumns: { sm: 'repeat(2, 1fr)' } }}>
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
          <Label htmlFor="guardian_phone">Primary Phone *</Label>
          <Input
            id="guardian_phone"
            type="tel"
            value={(values.guardian_phone as string) || ""}
            onChange={(e) => handleChange("guardian_phone", e.target.value)}
            aria-invalid={hasError("guardian_phone")}
            placeholder="+254712345678"
          />
          <FieldError error={getFieldError("guardian_phone")} />
        </Box>

        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
          <Label htmlFor="guardian_phone_secondary">Secondary Phone</Label>
          <Input
            id="guardian_phone_secondary"
            type="tel"
            value={(values.guardian_phone_secondary as string) || ""}
            onChange={(e) => handleChange("guardian_phone_secondary", e.target.value)}
            aria-invalid={hasError("guardian_phone_secondary")}
            placeholder="Optional"
          />
          <FieldError error={getFieldError("guardian_phone_secondary")} />
        </Box>
      </Box>

      <Box sx={{ display: 'grid', gap: 2, mt: 2, gridTemplateColumns: { sm: 'repeat(2, 1fr)' } }}>
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
          <Label htmlFor="guardian_email">Email</Label>
          <Input
            id="guardian_email"
            type="email"
            value={(values.guardian_email as string) || ""}
            onChange={(e) => handleChange("guardian_email", e.target.value)}
            aria-invalid={hasError("guardian_email")}
            placeholder="guardian@email.com"
          />
          <FieldError error={getFieldError("guardian_email")} />
        </Box>

        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
          <Label htmlFor="guardian_relationship">Relationship *</Label>
          <Select
            value={(values.guardian_relationship as string) || ""}
            onValueChange={(value) => handleChange("guardian_relationship", value as typeof GUARDIAN_RELATIONSHIPS[number])}
          >
            <SelectTrigger id="guardian_relationship" aria-invalid={hasError("guardian_relationship")}>
              <SelectValue placeholder="Select relationship" />
            </SelectTrigger>
            <SelectContent>
              {GUARDIAN_RELATIONSHIPS.map((rel) => (
                <SelectItem key={rel} value={rel}>
                  {rel.charAt(0).toUpperCase() + rel.slice(1)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <FieldError error={getFieldError("guardian_relationship")} />
        </Box>
      </Box>

      <Box sx={{ display: 'grid', gap: 2, mt: 2, gridTemplateColumns: { sm: 'repeat(2, 1fr)' } }}>
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
          <Label htmlFor="guardian_occupation">Occupation</Label>
          <Input
            id="guardian_occupation"
            value={(values.guardian_occupation as string) || ""}
            onChange={(e) => handleChange("guardian_occupation", e.target.value)}
            aria-invalid={hasError("guardian_occupation")}
            placeholder="Teacher, Doctor, etc."
          />
          <FieldError error={getFieldError("guardian_occupation")} />
        </Box>

        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
          <Label htmlFor="guardian_employer">Employer</Label>
          <Input
            id="guardian_employer"
            value={(values.guardian_employer as string) || ""}
            onChange={(e) => handleChange("guardian_employer", e.target.value)}
            aria-invalid={hasError("guardian_employer")}
            placeholder="Company Name"
          />
          <FieldError error={getFieldError("guardian_employer")} />
        </Box>
      </Box>

      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1, mt: 2 }}>
        <Label htmlFor="guardian_address">Address</Label>
        <Textarea
          id="guardian_address"
          value={(values.guardian_address as string) || ""}
          onChange={(e) => handleChange("guardian_address", e.target.value)}
          aria-invalid={hasError("guardian_address")}
          placeholder="Full address..."
          rows={2}
        />
        <FieldError error={getFieldError("guardian_address")} />
      </Box>
    </Box>
  );
}
