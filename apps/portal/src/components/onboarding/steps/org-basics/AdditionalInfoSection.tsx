import type { UseFormRegister, FieldErrors } from "react-hook-form";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Box } from "@mui/material";
import type { OrgBasicsForm } from "./orgBasicsSchema";

interface AdditionalInfoSectionProps {
  register: UseFormRegister<OrgBasicsForm>;
  errors: FieldErrors<OrgBasicsForm>;
}

export function AdditionalInfoSection({ register, errors }: AdditionalInfoSectionProps) {
  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, pt: 2, borderTop: 1, borderColor: 'divider' }}>
      <Box component="h3" sx={{ fontSize: '1.125rem', fontWeight: 600 }}>Additional Information</Box>

      <Box sx={{ display: 'grid', gridTemplateColumns: { md: 'repeat(2, 1fr)' }, gap: 2 }}>
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
          <Label htmlFor="principalName">Principal / Head Teacher Name</Label>
          <Input
            id="principalName"
            {...register("principalName")}
            placeholder="e.g., Dr. Jane Smith"
          />
          {errors.principalName && (
            <Box component="p" sx={{ fontSize: '0.875rem', color: 'error.main' }}>{errors.principalName.message}</Box>
          )}
        </Box>

        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
          <Label htmlFor="establishedYear">Year Established</Label>
          <Input
            id="establishedYear"
            {...register("establishedYear", {
              setValueAs: (v) => (v === "" || v === null ? undefined : Number(v)),
            })}
            type="number"
            min="1800"
            max={new Date().getFullYear()}
            placeholder="e.g., 1985"
          />
          {errors.establishedYear && (
            <Box component="p" sx={{ fontSize: '0.875rem', color: 'error.main' }}>{errors.establishedYear.message}</Box>
          )}
        </Box>
      </Box>
    </Box>
  );
}
