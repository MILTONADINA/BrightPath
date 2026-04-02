import type { UseFormRegister, FieldErrors } from "react-hook-form";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Box } from "@mui/material";
import type { OrgBasicsForm } from "./orgBasicsSchema";

interface ContactSectionProps {
  register: UseFormRegister<OrgBasicsForm>;
  errors: FieldErrors<OrgBasicsForm>;
}

export function ContactSection({ register, errors }: ContactSectionProps) {
  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, pt: 2, borderTop: 1, borderColor: 'divider' }}>
      <Box component="h3" sx={{ fontSize: '1.125rem', fontWeight: 600 }}>Contact Information</Box>

      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
        <Label htmlFor="address">Physical Address</Label>
        <Box
          component="textarea"
          id="address"
          {...register("address")}
          sx={{ display: 'flex', minHeight: '80px', width: '100%', borderRadius: 1, border: '1px solid', borderColor: 'divider', bgcolor: 'background.default', px: 1.5, py: 1, fontSize: '0.875rem', fontFamily: 'inherit', resize: 'vertical', '&:focus': { outline: 'none', borderColor: 'primary.main', boxShadow: '0 0 0 2px rgba(0,0,0,0.1)' }, '&:disabled': { cursor: 'not-allowed', opacity: 0.5 } }}
          placeholder="e.g., 123 Uhuru Highway, Westlands"
          rows={3}
        />
        {errors.address && (
          <Box component="p" sx={{ fontSize: '0.875rem', color: 'error.main' }}>{errors.address.message}</Box>
        )}
      </Box>

      <Box sx={{ display: 'grid', gridTemplateColumns: { md: 'repeat(2, 1fr)' }, gap: 2 }}>
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
          <Label htmlFor="city">City / Town</Label>
          <Input
            id="city"
            {...register("city")}
            placeholder="e.g., Nairobi"
          />
          {errors.city && (
            <Box component="p" sx={{ fontSize: '0.875rem', color: 'error.main' }}>{errors.city.message}</Box>
          )}
        </Box>

        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
          <Label htmlFor="postalCode">Postal Code</Label>
          <Input
            id="postalCode"
            {...register("postalCode")}
            placeholder="e.g., 00100"
          />
          {errors.postalCode && (
            <Box component="p" sx={{ fontSize: '0.875rem', color: 'error.main' }}>{errors.postalCode.message}</Box>
          )}
        </Box>
      </Box>

      <Box sx={{ display: 'grid', gridTemplateColumns: { md: 'repeat(2, 1fr)' }, gap: 2 }}>
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
          <Label htmlFor="phone">Phone Number</Label>
          <Input
            id="phone"
            {...register("phone")}
            type="tel"
            placeholder="+254722123456"
          />
          {errors.phone && (
            <Box component="p" sx={{ fontSize: '0.875rem', color: 'error.main' }}>{errors.phone.message}</Box>
          )}
          <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
            Include country code (e.g., +254 for Kenya)
          </Box>
        </Box>

        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
          <Label htmlFor="email">School Email</Label>
          <Input
            id="email"
            {...register("email")}
            type="email"
            placeholder="info@school.edu"
          />
          {errors.email && (
            <Box component="p" sx={{ fontSize: '0.875rem', color: 'error.main' }}>{errors.email.message}</Box>
          )}
        </Box>
      </Box>

      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
        <Label htmlFor="website">Website</Label>
        <Input
          id="website"
          {...register("website")}
          type="url"
          placeholder="https://www.school.edu"
        />
        {errors.website && (
          <Box component="p" sx={{ fontSize: '0.875rem', color: 'error.main' }}>{errors.website.message}</Box>
        )}
      </Box>
    </Box>
  );
}
