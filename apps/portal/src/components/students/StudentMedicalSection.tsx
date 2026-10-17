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
import { BLOOD_GROUPS, GENOTYPES } from "@/lib/validations/student";
import { BLOOD_GROUP_OPTIONS, GENOTYPE_OPTIONS } from "@/lib/constants/people";
import type { StudentFormData } from "@/lib/validations/student";

interface StudentMedicalSectionProps {
  values: Record<string, unknown>;
  handleChange: (field: keyof StudentFormData, value: StudentFormData[keyof StudentFormData]) => void;
  hasError: (field: keyof StudentFormData) => boolean;
  getFieldError: (field: keyof StudentFormData) => string | undefined;
}

export function StudentMedicalSection({ values, handleChange, hasError, getFieldError }: StudentMedicalSectionProps) {
  return (
    <Box>
      <Box component="h3" sx={{ fontWeight: 600, fontSize: '1.125rem', mb: 2 }}>Medical Information</Box>
      <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { sm: 'repeat(3, 1fr)' } }}>
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
          <Label htmlFor="blood_group">Blood Group</Label>
          <Select
            value={(values.blood_group as string) || ""}
            onValueChange={(value) => handleChange("blood_group", value as typeof BLOOD_GROUPS[number])}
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
          <FieldError error={getFieldError("blood_group")} />
        </Box>

        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
          <Label htmlFor="genotype">Genotype</Label>
          <Select
            value={(values.genotype as string) || ""}
            onValueChange={(value) => handleChange("genotype", value as typeof GENOTYPES[number])}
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
          <FieldError error={getFieldError("genotype")} />
        </Box>

        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
          <Label htmlFor="emergency_medical_contact">Emergency Medical Contact</Label>
          <Input
            id="emergency_medical_contact"
            value={(values.emergency_medical_contact as string) || ""}
            onChange={(e) => handleChange("emergency_medical_contact", e.target.value)}
            aria-invalid={hasError("emergency_medical_contact")}
            placeholder="Contact name & phone"
          />
          <FieldError error={getFieldError("emergency_medical_contact")} />
        </Box>
      </Box>

      <Box sx={{ display: 'grid', gap: 2, mt: 2, gridTemplateColumns: { sm: 'repeat(2, 1fr)' } }}>
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
          <Label htmlFor="known_allergies">Known Allergies</Label>
          <Textarea
            id="known_allergies"
            value={(values.known_allergies as string) || ""}
            onChange={(e) => handleChange("known_allergies", e.target.value)}
            aria-invalid={hasError("known_allergies")}
            placeholder="Peanuts, Penicillin, etc."
            rows={2}
          />
          <FieldError error={getFieldError("known_allergies")} />
        </Box>

        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
          <Label htmlFor="current_medications">Current Medications</Label>
          <Textarea
            id="current_medications"
            value={(values.current_medications as string) || ""}
            onChange={(e) => handleChange("current_medications", e.target.value)}
            aria-invalid={hasError("current_medications")}
            placeholder="List any current medications..."
            rows={2}
          />
          <FieldError error={getFieldError("current_medications")} />
        </Box>
      </Box>

      <Box sx={{ display: 'grid', gap: 2, mt: 2, gridTemplateColumns: { sm: 'repeat(2, 1fr)' } }}>
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
          <Label htmlFor="medical_conditions">Medical Conditions</Label>
          <Textarea
            id="medical_conditions"
            value={(values.medical_conditions as string) || ""}
            onChange={(e) => handleChange("medical_conditions", e.target.value)}
            aria-invalid={hasError("medical_conditions")}
            placeholder="Asthma, Diabetes, etc."
            rows={2}
          />
          <FieldError error={getFieldError("medical_conditions")} />
        </Box>

        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
          <Label htmlFor="disabilities">Disabilities</Label>
          <Textarea
            id="disabilities"
            value={(values.disabilities as string) || ""}
            onChange={(e) => handleChange("disabilities", e.target.value)}
            aria-invalid={hasError("disabilities")}
            placeholder="Describe any disabilities..."
            rows={2}
          />
          <FieldError error={getFieldError("disabilities")} />
        </Box>
      </Box>

      <Box sx={{ display: 'grid', gap: 2, mt: 2, gridTemplateColumns: { sm: 'repeat(2, 1fr)' } }}>
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
          <Label htmlFor="insurance_provider">Insurance Provider</Label>
          <Input
            id="insurance_provider"
            value={(values.insurance_provider as string) || ""}
            onChange={(e) => handleChange("insurance_provider", e.target.value)}
            aria-invalid={hasError("insurance_provider")}
            placeholder="Insurance Company"
          />
          <FieldError error={getFieldError("insurance_provider")} />
        </Box>

        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
          <Label htmlFor="insurance_policy_number">Policy Number</Label>
          <Input
            id="insurance_policy_number"
            value={(values.insurance_policy_number as string) || ""}
            onChange={(e) => handleChange("insurance_policy_number", e.target.value)}
            aria-invalid={hasError("insurance_policy_number")}
            placeholder="Policy ID"
          />
          <FieldError error={getFieldError("insurance_policy_number")} />
        </Box>
      </Box>

      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1, mt: 2 }}>
        <Label htmlFor="special_dietary_requirements">Special Dietary Requirements</Label>
        <Textarea
          id="special_dietary_requirements"
          value={(values.special_dietary_requirements as string) || ""}
          onChange={(e) => handleChange("special_dietary_requirements", e.target.value)}
          aria-invalid={hasError("special_dietary_requirements")}
          placeholder="Vegetarian, Halal, Gluten-free, etc."
          rows={2}
        />
        <FieldError error={getFieldError("special_dietary_requirements")} />
      </Box>
    </Box>
  );
}
