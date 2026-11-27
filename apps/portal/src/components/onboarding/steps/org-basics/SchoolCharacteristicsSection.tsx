import type { UseFormRegister, UseFormSetValue, UseFormWatch, FieldErrors } from "react-hook-form";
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
import type { OrgBasicsForm } from "./orgBasicsSchema";
import { InstitutionLevelSelect } from "@/components/institution/InstitutionLevelSelect";

interface SchoolCharacteristicsSectionProps {
  register: UseFormRegister<OrgBasicsForm>;
  setValue: UseFormSetValue<OrgBasicsForm>;
  watch: UseFormWatch<OrgBasicsForm>;
  errors: FieldErrors<OrgBasicsForm>;
}

export function SchoolCharacteristicsSection({
  register,
  setValue,
  watch,
  errors,
}: SchoolCharacteristicsSectionProps) {
  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, pt: 2, borderTop: 1, borderColor: 'divider' }}>
      <Box component="h3" sx={{ fontSize: '1.125rem', fontWeight: 600 }}>School Characteristics</Box>

      <InstitutionLevelSelect
        id="institutionLevel"
        value={watch("institutionLevel") ?? ""}
        onChange={(level) => setValue("institutionLevel", level)}
        error={!!errors.institutionLevel}
        helperText={errors.institutionLevel?.message}
      />

      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
        <Label htmlFor="curriculum">Curriculum</Label>
        <Select
          value={watch("curriculum") ?? ""}
          onValueChange={(value: string) => {
            setValue("curriculum", value);
          }}
        >
          <SelectTrigger id="curriculum">
            <SelectValue placeholder="Select curriculum (optional)" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="kcse">KCSE (Kenya Certificate of Secondary Education)</SelectItem>
            <SelectItem value="kcpe">KCPE (Kenya Certificate of Primary Education)</SelectItem>
            <SelectItem value="cbc">CBC (Competency-Based Curriculum)</SelectItem>
            <SelectItem value="igcse">IGCSE (International General Certificate)</SelectItem>
            <SelectItem value="ib">IB (International Baccalaureate)</SelectItem>
            <SelectItem value="cambridge">Cambridge International</SelectItem>
            <SelectItem value="american">American Curriculum</SelectItem>
            <SelectItem value="british">British Curriculum</SelectItem>
            <SelectItem value="french">French Baccalaureate</SelectItem>
            <SelectItem value="waec">WAEC (West African Examinations Council)</SelectItem>
            <SelectItem value="neco">NECO (National Examinations Council)</SelectItem>
            <SelectItem value="zimsec">ZIMSEC (Zimbabwe School Examinations Council)</SelectItem>
            <SelectItem value="other">Other / Mixed</SelectItem>
          </SelectContent>
        </Select>
        {errors.curriculum && (
          <Box component="p" sx={{ fontSize: '0.875rem', color: 'error.main' }}>{errors.curriculum.message}</Box>
        )}
      </Box>

      <Box sx={{ display: 'grid', gridTemplateColumns: { md: 'repeat(2, 1fr)' }, gap: 2 }}>
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
          <Label htmlFor="boardingType">Boarding Type</Label>
          <Select
            value={watch("boardingType") ?? ""}
            onValueChange={(value) => {
              if (value === "day" || value === "boarding" || value === "mixed") {
                setValue("boardingType", value);
              }
            }}
          >
            <SelectTrigger id="boardingType">
              <SelectValue placeholder="Select type (optional)" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="day">Day School Only</SelectItem>
              <SelectItem value="boarding">Boarding School Only</SelectItem>
              <SelectItem value="mixed">Day &amp; Boarding</SelectItem>
            </SelectContent>
          </Select>
          {errors.boardingType && (
            <Box component="p" sx={{ fontSize: '0.875rem', color: 'error.main' }}>{errors.boardingType.message}</Box>
          )}
        </Box>

        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
          <Label htmlFor="gender">Gender</Label>
          <Select
            value={watch("gender") ?? ""}
            onValueChange={(value) => {
              if (value === "co-ed" || value === "boys" || value === "girls") {
                setValue("gender", value);
              }
            }}
          >
            <SelectTrigger id="gender">
              <SelectValue placeholder="Select gender (optional)" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="co-ed">Co-Educational (Mixed)</SelectItem>
              <SelectItem value="boys">Boys Only</SelectItem>
              <SelectItem value="girls">Girls Only</SelectItem>
            </SelectContent>
          </Select>
          {errors.gender && (
            <Box component="p" sx={{ fontSize: '0.875rem', color: 'error.main' }}>{errors.gender.message}</Box>
          )}
        </Box>
      </Box>

      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
        <Label htmlFor="capacity">Student Capacity</Label>
        <Input
          id="capacity"
          {...register("capacity", {
            setValueAs: (v) => (v === "" || v === null ? undefined : Number(v)),
          })}
          type="number"
          min="0"
          max="50000"
          placeholder="e.g., 1500"
        />
        {errors.capacity && (
          <Box component="p" sx={{ fontSize: '0.875rem', color: 'error.main' }}>{errors.capacity.message}</Box>
        )}
        <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
          Maximum number of students the school can accommodate
        </Box>
      </Box>
    </Box>
  );
}
