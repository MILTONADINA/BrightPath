import Box from "@mui/material/Box";
import { CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { INSTITUTION_LEVELS } from "@/lib/constants/institution-levels";
import { ALL_AFRICAN_COUNTRIES } from "@/lib/constants/countries";
import type { UseFormRegister, UseFormWatch, UseFormSetValue, FieldErrors } from "react-hook-form";

const COUNTRIES = ALL_AFRICAN_COUNTRIES;

interface SchoolFormValues {
  numberOfSchools: number;
  currency: string;
  schools: Array<{
    name: string;
    level: string;
    country: string;
    principalName: string;
    principalEmail: string;
    principalPhone: string;
  }>;
}

interface SchoolDetailCardProps {
  index: number;
  fieldId: string;
  register: UseFormRegister<SchoolFormValues>;
  watch: UseFormWatch<SchoolFormValues>;
  setValue: UseFormSetValue<SchoolFormValues>;
  errors: FieldErrors<SchoolFormValues>;
}

export function SchoolDetailCard({
  index,
  register,
  watch,
  setValue,
  errors,
}: SchoolDetailCardProps) {
  return (
    <Card sx={{ border: '2px solid', borderColor: 'divider' }}>
      <CardHeader sx={{ pb: 2 }}>
        <CardTitle sx={{ fontSize: '1rem' }}>
          School {index + 1}
        </CardTitle>
      </CardHeader>
      <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
        <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', md: 'repeat(2, 1fr)' }, gap: 2 }}>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1, gridColumn: { md: 'span 2' } }}>
            <Label htmlFor={`schools.${index}.name`}>School name *</Label>
            <Input
              id={`schools.${index}.name`}
              {...register(`schools.${index}.name`)}
              placeholder="e.g., Greenwood Secondary School"
            />
            {errors.schools?.[index]?.name && (
              <Box component="p" sx={{ fontSize: '0.875rem', color: 'error.main' }}>
                {errors.schools[index]?.name?.message}
              </Box>
            )}
          </Box>

          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            <Label>Institution level *</Label>
            <Select
              value={watch(`schools.${index}.level`)}
              onValueChange={(value) => setValue(`schools.${index}.level`, value)}
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {INSTITUTION_LEVELS.map((level) => (
                  <SelectItem key={level.value} value={level.value}>
                    {level.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {errors.schools?.[index]?.level && (
              <Box component="p" sx={{ fontSize: '0.875rem', color: 'error.main' }}>
                {errors.schools[index]?.level?.message}
              </Box>
            )}
          </Box>

          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            <Label>Country *</Label>
            <Select
              value={watch(`schools.${index}.country`)}
              onValueChange={(value) => setValue(`schools.${index}.country`, value)}
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {COUNTRIES.map((country) => (
                  <SelectItem key={country.code} value={country.code}>
                    {country.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {errors.schools?.[index]?.country && (
              <Box component="p" sx={{ fontSize: '0.875rem', color: 'error.main' }}>
                {errors.schools[index]?.country?.message}
              </Box>
            )}
          </Box>

          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1, gridColumn: { md: 'span 2' } }}>
            <Label htmlFor={`schools.${index}.principalName`}>Principal name *</Label>
            <Input
              id={`schools.${index}.principalName`}
              {...register(`schools.${index}.principalName`)}
              placeholder="e.g., John Kamau"
            />
            {errors.schools?.[index]?.principalName && (
              <Box component="p" sx={{ fontSize: '0.875rem', color: 'error.main' }}>
                {errors.schools[index]?.principalName?.message}
              </Box>
            )}
          </Box>

          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            <Label htmlFor={`schools.${index}.principalEmail`}>Principal email *</Label>
            <Input
              id={`schools.${index}.principalEmail`}
              type="email"
              {...register(`schools.${index}.principalEmail`)}
              placeholder="principal@school.com"
            />
            {errors.schools?.[index]?.principalEmail && (
              <Box component="p" sx={{ fontSize: '0.875rem', color: 'error.main' }}>
                {errors.schools[index]?.principalEmail?.message}
              </Box>
            )}
          </Box>

          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            <Label htmlFor={`schools.${index}.principalPhone`}>Principal phone *</Label>
            <Input
              id={`schools.${index}.principalPhone`}
              {...register(`schools.${index}.principalPhone`)}
              placeholder="+254712345678"
            />
            {errors.schools?.[index]?.principalPhone && (
              <Box component="p" sx={{ fontSize: '0.875rem', color: 'error.main' }}>
                {errors.schools[index]?.principalPhone?.message}
              </Box>
            )}
          </Box>
        </Box>
      </CardContent>
    </Card>
  );
}
