import Box from "@mui/material/Box";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { UseFormRegister, FieldErrors } from "react-hook-form";
import type { InviteFormData } from "./InviteUserWizard";

interface InviteStepBasicInfoProps {
  register: UseFormRegister<InviteFormData>;
  errors: FieldErrors<InviteFormData>;
}

export function InviteStepBasicInfo({ register, errors }: InviteStepBasicInfoProps) {
  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
        <Label htmlFor="full_name">
          Full Name <Box component="span" sx={{ color: 'error.main' }}>*</Box>
        </Label>
        <Input
          id="full_name"
          {...register("full_name")}
          placeholder="John Doe"
        />
        {errors.full_name && (
          <Box component="p" sx={{ fontSize: '0.875rem', color: 'error.main' }}>{errors.full_name.message}</Box>
        )}
      </Box>

      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
        <Label htmlFor="email">
          Email <Box component="span" sx={{ color: 'error.main' }}>*</Box>
        </Label>
        <Input
          id="email"
          type="email"
          {...register("email")}
          placeholder="john.doe@school.com"
        />
        {errors.email && (
          <Box component="p" sx={{ fontSize: '0.875rem', color: 'error.main' }}>{errors.email.message}</Box>
        )}
      </Box>

      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
        <Label htmlFor="phone">Phone</Label>
        <Input
          id="phone"
          {...register("phone")}
          placeholder="+254712345678"
        />
      </Box>
    </Box>
  );
}
