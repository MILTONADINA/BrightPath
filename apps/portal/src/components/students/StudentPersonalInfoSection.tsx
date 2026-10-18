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
import { GENDER_OPTIONS } from "@/lib/constants/people";
import type { StudentFormData } from "@/lib/validations/student";

interface StudentPersonalInfoSectionProps {
  values: Record<string, unknown>;
  handleChange: (field: keyof StudentFormData, value: StudentFormData[keyof StudentFormData]) => void;
  hasError: (field: keyof StudentFormData) => boolean;
  getFieldError: (field: keyof StudentFormData) => string | undefined;
}

export function StudentPersonalInfoSection({ values, handleChange, hasError, getFieldError }: StudentPersonalInfoSectionProps) {
  return (
    <Box>
      <Box component="h3" sx={{ fontWeight: 600, fontSize: '1.125rem', mb: 2 }}>Personal Information</Box>
      <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { sm: 'repeat(3, 1fr)' } }}>
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
          <Label htmlFor="first_name">First Name *</Label>
          <Input
            id="first_name"
            value={(values.first_name as string) || ""}
            onChange={(e) => handleChange("first_name", e.target.value)}
            aria-invalid={hasError("first_name")}
            placeholder="John"
          />
          <FieldError error={getFieldError("first_name")} />
        </Box>

        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
          <Label htmlFor="middle_name">Middle Name</Label>
          <Input
            id="middle_name"
            value={(values.middle_name as string) || ""}
            onChange={(e) => handleChange("middle_name", e.target.value)}
            aria-invalid={hasError("middle_name")}
            placeholder="Optional"
          />
          <FieldError error={getFieldError("middle_name")} />
        </Box>

        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
          <Label htmlFor="last_name">Last Name *</Label>
          <Input
            id="last_name"
            value={(values.last_name as string) || ""}
            onChange={(e) => handleChange("last_name", e.target.value)}
            aria-invalid={hasError("last_name")}
            placeholder="Doe"
          />
          <FieldError error={getFieldError("last_name")} />
        </Box>
      </Box>

      <Box sx={{ display: 'grid', gap: 2, mt: 2, gridTemplateColumns: { sm: 'repeat(2, 1fr)' } }}>
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
          <Label htmlFor="preferred_name">Preferred Name</Label>
          <Input
            id="preferred_name"
            value={(values.preferred_name as string) || ""}
            onChange={(e) => handleChange("preferred_name", e.target.value)}
            aria-invalid={hasError("preferred_name")}
            placeholder="Nickname"
          />
          <FieldError error={getFieldError("preferred_name")} />
        </Box>

        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
          <Label htmlFor="gender">Gender *</Label>
          <Select
            value={(values.gender as string) || ""}
            onValueChange={(value) => handleChange("gender", value)}
          >
            <SelectTrigger id="gender" aria-invalid={hasError("gender")}>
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
          <FieldError error={getFieldError("gender")} />
        </Box>
      </Box>

      <Box sx={{ display: 'grid', gap: 2, mt: 2, gridTemplateColumns: { sm: 'repeat(2, 1fr)' } }}>
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
          <Label htmlFor="date_of_birth">Date of Birth *</Label>
          <Input
            id="date_of_birth"
            type="date"
            value={
              values.date_of_birth instanceof Date
                ? values.date_of_birth.toISOString().split("T")[0]
                : ""
            }
            onChange={(e) =>
              handleChange("date_of_birth", new Date(e.target.value))
            }
            aria-invalid={hasError("date_of_birth")}
          />
          <FieldError error={getFieldError("date_of_birth")} />
        </Box>

        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
          <Label htmlFor="nationality">Nationality (Country Code)</Label>
          <Input
            id="nationality"
            value={(values.nationality as string) || ""}
            onChange={(e) => handleChange("nationality", e.target.value.toUpperCase())}
            aria-invalid={hasError("nationality")}
            placeholder="KE, NG, ZA..."
            maxLength={2}
          />
          <FieldError error={getFieldError("nationality")} />
        </Box>
      </Box>

      <Box sx={{ display: 'grid', gap: 2, mt: 2, gridTemplateColumns: { sm: 'repeat(2, 1fr)' } }}>
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
          <Label htmlFor="national_id">National ID</Label>
          <Input
            id="national_id"
            value={(values.national_id as string) || ""}
            onChange={(e) => handleChange("national_id", e.target.value)}
            aria-invalid={hasError("national_id")}
            placeholder="ID Number"
          />
          <FieldError error={getFieldError("national_id")} />
        </Box>

        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
          <Label htmlFor="phone">Phone</Label>
          <Input
            id="phone"
            type="tel"
            value={(values.phone as string) || ""}
            onChange={(e) => handleChange("phone", e.target.value)}
            aria-invalid={hasError("phone")}
            placeholder="+254712345678"
          />
          <FieldError error={getFieldError("phone")} />
        </Box>
      </Box>

      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1, mt: 2 }}>
        <Label htmlFor="special_needs">Special Needs / Accommodations</Label>
        <Textarea
          id="special_needs"
          value={(values.special_needs as string) || ""}
          onChange={(e) => handleChange("special_needs", e.target.value)}
          aria-invalid={hasError("special_needs")}
          placeholder="Describe any special needs or accommodations required..."
          rows={2}
        />
        <FieldError error={getFieldError("special_needs")} />
      </Box>
    </Box>
  );
}
