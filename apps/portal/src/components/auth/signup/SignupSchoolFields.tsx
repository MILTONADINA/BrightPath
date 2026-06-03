/**
 * Standalone school fields for signup form.
 * Extracted from SignupForm.tsx — school name, type, and country selection.
 */

import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Box } from "@mui/material";
import { getCurrencyForCountry, getCountryPreset, getTimezoneForCountry } from "@/lib/constants/countryMappings";
import { AfricanCountrySelect } from "./AfricanCountrySelect";

interface SignupSchoolFieldsProps {
  schoolName: string;
  schoolType: string;
  country: string;
  errors: Record<string, string>;
  onSchoolNameChange: (value: string) => void;
  onSchoolTypeChange: (value: string) => void;
  onCountryChange: (value: string) => void;
}

export function SignupSchoolFields({
  schoolName,
  schoolType,
  country,
  errors,
  onSchoolNameChange,
  onSchoolTypeChange,
  onCountryChange,
}: SignupSchoolFieldsProps) {
  return (
    <>
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
        <Label
          htmlFor="schoolName"
          sx={{ fontSize: { sm: '1rem' } }}
        >
          School name *
        </Label>
        <Input
          id="schoolName"
          type="text"
          placeholder="Green Valley High School"
          value={schoolName}
          onChange={(e) => onSchoolNameChange(e.target.value)}
          sx={{ height: { sm: 48 }, fontSize: '1rem' }}
          required
        />
        {errors.schoolName && (
          <Box component="p" sx={{ fontSize: { sm: '0.875rem' }, color: 'error.main' }}>
            {errors.schoolName}
          </Box>
        )}
      </Box>

      <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 2 }}>
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
          <Label htmlFor="schoolType">School Type *</Label>
          <Select
            value={schoolType}
            onValueChange={onSchoolTypeChange}
          >
            <SelectTrigger id="schoolType" sx={{ height: { sm: 48 } }}>
              <SelectValue placeholder="Select type" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="primary">Primary</SelectItem>
              <SelectItem value="secondary">Secondary</SelectItem>
              <SelectItem value="tertiary">Tertiary/College</SelectItem>
              <SelectItem value="vocational">Vocational</SelectItem>
              <SelectItem value="other">Other</SelectItem>
            </SelectContent>
          </Select>
          {errors.schoolType && (
            <Box component="p" sx={{ fontSize: { sm: '0.875rem' }, color: 'error.main' }}>
              {errors.schoolType}
            </Box>
          )}
        </Box>

        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
          <Label htmlFor="country">Country *</Label>
          <AfricanCountrySelect value={country} onValueChange={onCountryChange} />
          {errors.country && (
            <Box component="p" sx={{ fontSize: { sm: '0.875rem' }, color: 'error.main' }}>
              {errors.country}
            </Box>
          )}
          {/* Currency & Timezone auto-populated from selected country */}
          {country && (
            <Box sx={{ mt: { sm: 1.5 }, p: { sm: 1.5 }, borderRadius: 1, border: 1, borderColor: 'divider', bgcolor: 'action.hover' }}>
              <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: { sm: 1.5 } }}>
                <div>
                  <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>Currency</Box>
                  <Box component="p" sx={{ fontSize: { sm: '1rem' }, fontWeight: 600, color: 'primary.main' }}>
                    {getCurrencyForCountry(country)}
                  </Box>
                </div>
                <div>
                  <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>Timezone</Box>
                  <Box component="p" sx={{ fontSize: { sm: '0.875rem' }, fontWeight: 500, color: 'text.primary' }}>
                    {getTimezoneForCountry(country)}
                  </Box>
                </div>
              </Box>
              <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary', mt: 1, pt: 1, borderTop: 1, borderColor: 'divider' }}>
                Auto-detected: {getCountryPreset(country)?.name}
              </Box>
            </Box>
          )}
        </Box>
      </Box>
    </>
  );
}
