import Box from "@mui/material/Box";
import { useValidatedForm, FieldError } from "@/hooks/useValidatedForm";
import { studentSchema, StudentFormData, BLOOD_GROUPS, GENOTYPES, GUARDIAN_RELATIONSHIPS } from "@/lib/validations/student";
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
import { GENDER_OPTIONS, GUARDIAN_TITLES, BLOOD_GROUP_OPTIONS, GENOTYPE_OPTIONS } from "@/lib/constants/people";
import { Separator } from "@/components/ui/separator";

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
    <Box component="form" onSubmit={form.handleSubmit} sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      {/* === Personal Information === */}
      <Box>
        <Box component="h3" sx={{ fontWeight: 600, fontSize: '1.125rem', mb: 2 }}>Personal Information</Box>
        <Box sx={{ display: 'grid', gap: 2 ,  gridTemplateColumns: { sm: 'repeat(3, 1fr)' } }}>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            <Label htmlFor="first_name">First Name *</Label>
            <Input
              id="first_name"
              value={form.values.first_name || ""}
              onChange={(e) => form.handleChange("first_name", e.target.value)}
              aria-invalid={form.hasError("first_name")}
              placeholder="John"
            />
            <FieldError error={form.getFieldError("first_name")} />
          </Box>

          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            <Label htmlFor="middle_name">Middle Name</Label>
            <Input
              id="middle_name"
              value={form.values.middle_name || ""}
              onChange={(e) => form.handleChange("middle_name", e.target.value)}
              aria-invalid={form.hasError("middle_name")}
              placeholder="Optional"
            />
            <FieldError error={form.getFieldError("middle_name")} />
          </Box>

          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            <Label htmlFor="last_name">Last Name *</Label>
            <Input
              id="last_name"
              value={form.values.last_name || ""}
              onChange={(e) => form.handleChange("last_name", e.target.value)}
              aria-invalid={form.hasError("last_name")}
              placeholder="Doe"
            />
            <FieldError error={form.getFieldError("last_name")} />
          </Box>
        </Box>

        <Box sx={{ display: 'grid', gap: 2, mt: 2 ,  gridTemplateColumns: { sm: 'repeat(2, 1fr)' } }}>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            <Label htmlFor="preferred_name">Preferred Name</Label>
            <Input
              id="preferred_name"
              value={form.values.preferred_name || ""}
              onChange={(e) => form.handleChange("preferred_name", e.target.value)}
              aria-invalid={form.hasError("preferred_name")}
              placeholder="Nickname"
            />
            <FieldError error={form.getFieldError("preferred_name")} />
          </Box>

          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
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
          </Box>
        </Box>

        <Box sx={{ display: 'grid', gap: 2, mt: 2 ,  gridTemplateColumns: { sm: 'repeat(2, 1fr)' } }}>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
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
          </Box>

          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            <Label htmlFor="nationality">Nationality (Country Code)</Label>
            <Input
              id="nationality"
              value={form.values.nationality || ""}
              onChange={(e) => form.handleChange("nationality", e.target.value.toUpperCase())}
              aria-invalid={form.hasError("nationality")}
              placeholder="KE, NG, ZA..."
              maxLength={2}
            />
            <FieldError error={form.getFieldError("nationality")} />
          </Box>
        </Box>

        <Box sx={{ display: 'grid', gap: 2, mt: 2 ,  gridTemplateColumns: { sm: 'repeat(2, 1fr)' } }}>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            <Label htmlFor="national_id">National ID</Label>
            <Input
              id="national_id"
              value={form.values.national_id || ""}
              onChange={(e) => form.handleChange("national_id", e.target.value)}
              aria-invalid={form.hasError("national_id")}
              placeholder="ID Number"
            />
            <FieldError error={form.getFieldError("national_id")} />
          </Box>

          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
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
          </Box>
        </Box>

        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1, mt: 2 }}>
          <Label htmlFor="special_needs">Special Needs / Accommodations</Label>
          <Textarea
            id="special_needs"
            value={form.values.special_needs || ""}
            onChange={(e) => form.handleChange("special_needs", e.target.value)}
            aria-invalid={form.hasError("special_needs")}
            placeholder="Describe any special needs or accommodations required..."
            rows={2}
          />
          <FieldError error={form.getFieldError("special_needs")} />
        </Box>
      </Box>

      <Separator />

      {/* === Admission Details === */}
      <Box>
        <Box component="h3" sx={{ fontWeight: 600, fontSize: '1.125rem', mb: 2 }}>Admission Details</Box>
        <Box sx={{ display: 'grid', gap: 2 ,  gridTemplateColumns: { sm: 'repeat(2, 1fr)' } }}>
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
      <Box>
        <Box component="h3" sx={{ fontWeight: 600, fontSize: '1.125rem', mb: 2 }}>Guardian Information</Box>
        <Box sx={{ display: 'grid', gap: 2 ,  gridTemplateColumns: { sm: 'repeat(4, 1fr)' } }}>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            <Label htmlFor="guardian_title">Title</Label>
            <Select
              value={form.values.guardian_title || ""}
              onValueChange={(value) => form.handleChange("guardian_title", value)}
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

          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 ,  gridColumn: { sm: 'span 1' } }}>
            <Label htmlFor="guardian_first_name">First Name *</Label>
            <Input
              id="guardian_first_name"
              value={form.values.guardian_first_name || ""}
              onChange={(e) => form.handleChange("guardian_first_name", e.target.value)}
              aria-invalid={form.hasError("guardian_first_name")}
              placeholder="Jane"
            />
            <FieldError error={form.getFieldError("guardian_first_name")} />
          </Box>

          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 ,  gridColumn: { sm: 'span 2' } }}>
            <Label htmlFor="guardian_last_name">Last Name *</Label>
            <Input
              id="guardian_last_name"
              value={form.values.guardian_last_name || ""}
              onChange={(e) => form.handleChange("guardian_last_name", e.target.value)}
              aria-invalid={form.hasError("guardian_last_name")}
              placeholder="Doe"
            />
            <FieldError error={form.getFieldError("guardian_last_name")} />
          </Box>
        </Box>

        <Box sx={{ display: 'grid', gap: 2, mt: 2 ,  gridTemplateColumns: { sm: 'repeat(2, 1fr)' } }}>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            <Label htmlFor="guardian_phone">Primary Phone *</Label>
            <Input
              id="guardian_phone"
              type="tel"
              value={form.values.guardian_phone || ""}
              onChange={(e) => form.handleChange("guardian_phone", e.target.value)}
              aria-invalid={form.hasError("guardian_phone")}
              placeholder="+254712345678"
            />
            <FieldError error={form.getFieldError("guardian_phone")} />
          </Box>

          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            <Label htmlFor="guardian_phone_secondary">Secondary Phone</Label>
            <Input
              id="guardian_phone_secondary"
              type="tel"
              value={form.values.guardian_phone_secondary || ""}
              onChange={(e) => form.handleChange("guardian_phone_secondary", e.target.value)}
              aria-invalid={form.hasError("guardian_phone_secondary")}
              placeholder="Optional"
            />
            <FieldError error={form.getFieldError("guardian_phone_secondary")} />
          </Box>
        </Box>

        <Box sx={{ display: 'grid', gap: 2, mt: 2 ,  gridTemplateColumns: { sm: 'repeat(2, 1fr)' } }}>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            <Label htmlFor="guardian_email">Email</Label>
            <Input
              id="guardian_email"
              type="email"
              value={form.values.guardian_email || ""}
              onChange={(e) => form.handleChange("guardian_email", e.target.value)}
              aria-invalid={form.hasError("guardian_email")}
              placeholder="guardian@email.com"
            />
            <FieldError error={form.getFieldError("guardian_email")} />
          </Box>

          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            <Label htmlFor="guardian_relationship">Relationship *</Label>
            <Select
              value={form.values.guardian_relationship || ""}
              onValueChange={(value) => form.handleChange("guardian_relationship", value as typeof GUARDIAN_RELATIONSHIPS[number])}
            >
              <SelectTrigger id="guardian_relationship" aria-invalid={form.hasError("guardian_relationship")}>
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
            <FieldError error={form.getFieldError("guardian_relationship")} />
          </Box>
        </Box>

        <Box sx={{ display: 'grid', gap: 2, mt: 2 ,  gridTemplateColumns: { sm: 'repeat(2, 1fr)' } }}>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            <Label htmlFor="guardian_occupation">Occupation</Label>
            <Input
              id="guardian_occupation"
              value={form.values.guardian_occupation || ""}
              onChange={(e) => form.handleChange("guardian_occupation", e.target.value)}
              aria-invalid={form.hasError("guardian_occupation")}
              placeholder="Teacher, Doctor, etc."
            />
            <FieldError error={form.getFieldError("guardian_occupation")} />
          </Box>

          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            <Label htmlFor="guardian_employer">Employer</Label>
            <Input
              id="guardian_employer"
              value={form.values.guardian_employer || ""}
              onChange={(e) => form.handleChange("guardian_employer", e.target.value)}
              aria-invalid={form.hasError("guardian_employer")}
              placeholder="Company Name"
            />
            <FieldError error={form.getFieldError("guardian_employer")} />
          </Box>
        </Box>

        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1, mt: 2 }}>
          <Label htmlFor="guardian_address">Address</Label>
          <Textarea
            id="guardian_address"
            value={form.values.guardian_address || ""}
            onChange={(e) => form.handleChange("guardian_address", e.target.value)}
            aria-invalid={form.hasError("guardian_address")}
            placeholder="Full address..."
            rows={2}
          />
          <FieldError error={form.getFieldError("guardian_address")} />
        </Box>
      </Box>

      <Separator />

      {/* === Medical Information === */}
      <Box>
        <Box component="h3" sx={{ fontWeight: 600, fontSize: '1.125rem', mb: 2 }}>Medical Information</Box>
        <Box sx={{ display: 'grid', gap: 2 ,  gridTemplateColumns: { sm: 'repeat(3, 1fr)' } }}>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            <Label htmlFor="blood_group">Blood Group</Label>
            <Select
              value={form.values.blood_group || ""}
              onValueChange={(value) => form.handleChange("blood_group", value as typeof BLOOD_GROUPS[number])}
            >
              <SelectTrigger id="blood_group">
                <SelectValue placeholder="Select" />
              </SelectTrigger>
              <SelectContent>
                {BLOOD_GROUP_OPTIONS.map((option) => (
                  <SelectItem key={option.value} value={option.value}>
                    {option.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <FieldError error={form.getFieldError("blood_group")} />
          </Box>

          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            <Label htmlFor="genotype">Genotype</Label>
            <Select
              value={form.values.genotype || ""}
              onValueChange={(value) => form.handleChange("genotype", value as typeof GENOTYPES[number])}
            >
              <SelectTrigger id="genotype">
                <SelectValue placeholder="Select" />
              </SelectTrigger>
              <SelectContent>
                {GENOTYPE_OPTIONS.map((option) => (
                  <SelectItem key={option.value} value={option.value}>
                    {option.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <FieldError error={form.getFieldError("genotype")} />
          </Box>

          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            <Label htmlFor="emergency_medical_contact">Emergency Medical Contact</Label>
            <Input
              id="emergency_medical_contact"
              value={form.values.emergency_medical_contact || ""}
              onChange={(e) => form.handleChange("emergency_medical_contact", e.target.value)}
              aria-invalid={form.hasError("emergency_medical_contact")}
              placeholder="Contact name & phone"
            />
            <FieldError error={form.getFieldError("emergency_medical_contact")} />
          </Box>
        </Box>

        <Box sx={{ display: 'grid', gap: 2, mt: 2 ,  gridTemplateColumns: { sm: 'repeat(2, 1fr)' } }}>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            <Label htmlFor="known_allergies">Known Allergies</Label>
            <Textarea
              id="known_allergies"
              value={form.values.known_allergies || ""}
              onChange={(e) => form.handleChange("known_allergies", e.target.value)}
              aria-invalid={form.hasError("known_allergies")}
              placeholder="Peanuts, Penicillin, etc."
              rows={2}
            />
            <FieldError error={form.getFieldError("known_allergies")} />
          </Box>

          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            <Label htmlFor="current_medications">Current Medications</Label>
            <Textarea
              id="current_medications"
              value={form.values.current_medications || ""}
              onChange={(e) => form.handleChange("current_medications", e.target.value)}
              aria-invalid={form.hasError("current_medications")}
              placeholder="List any current medications..."
              rows={2}
            />
            <FieldError error={form.getFieldError("current_medications")} />
          </Box>
        </Box>

        <Box sx={{ display: 'grid', gap: 2, mt: 2 ,  gridTemplateColumns: { sm: 'repeat(2, 1fr)' } }}>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            <Label htmlFor="medical_conditions">Medical Conditions</Label>
            <Textarea
              id="medical_conditions"
              value={form.values.medical_conditions || ""}
              onChange={(e) => form.handleChange("medical_conditions", e.target.value)}
              aria-invalid={form.hasError("medical_conditions")}
              placeholder="Asthma, Diabetes, etc."
              rows={2}
            />
            <FieldError error={form.getFieldError("medical_conditions")} />
          </Box>

          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            <Label htmlFor="disabilities">Disabilities</Label>
            <Textarea
              id="disabilities"
              value={form.values.disabilities || ""}
              onChange={(e) => form.handleChange("disabilities", e.target.value)}
              aria-invalid={form.hasError("disabilities")}
              placeholder="Describe any disabilities..."
              rows={2}
            />
            <FieldError error={form.getFieldError("disabilities")} />
          </Box>
        </Box>

        <Box sx={{ display: 'grid', gap: 2, mt: 2 ,  gridTemplateColumns: { sm: 'repeat(2, 1fr)' } }}>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            <Label htmlFor="insurance_provider">Insurance Provider</Label>
            <Input
              id="insurance_provider"
              value={form.values.insurance_provider || ""}
              onChange={(e) => form.handleChange("insurance_provider", e.target.value)}
              aria-invalid={form.hasError("insurance_provider")}
              placeholder="Insurance Company"
            />
            <FieldError error={form.getFieldError("insurance_provider")} />
          </Box>

          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            <Label htmlFor="insurance_policy_number">Policy Number</Label>
            <Input
              id="insurance_policy_number"
              value={form.values.insurance_policy_number || ""}
              onChange={(e) => form.handleChange("insurance_policy_number", e.target.value)}
              aria-invalid={form.hasError("insurance_policy_number")}
              placeholder="Policy ID"
            />
            <FieldError error={form.getFieldError("insurance_policy_number")} />
          </Box>
        </Box>

        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1, mt: 2 }}>
          <Label htmlFor="special_dietary_requirements">Special Dietary Requirements</Label>
          <Textarea
            id="special_dietary_requirements"
            value={form.values.special_dietary_requirements || ""}
            onChange={(e) => form.handleChange("special_dietary_requirements", e.target.value)}
            aria-invalid={form.hasError("special_dietary_requirements")}
            placeholder="Vegetarian, Halal, Gluten-free, etc."
            rows={2}
          />
          <FieldError error={form.getFieldError("special_dietary_requirements")} />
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
