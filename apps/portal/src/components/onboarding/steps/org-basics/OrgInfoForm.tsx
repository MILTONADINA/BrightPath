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
import { TIMEZONES } from "@/lib/constants/timezones";
import { LOCALES } from "@/lib/constants/locales";
import { Box } from "@mui/material";
import type { OrgBasicsForm, CountryPreset } from "./orgBasicsSchema";

interface OrgInfoFormProps {
  register: UseFormRegister<OrgBasicsForm>;
  setValue: UseFormSetValue<OrgBasicsForm>;
  watch: UseFormWatch<OrgBasicsForm>;
  errors: FieldErrors<OrgBasicsForm>;
  countryPresets: CountryPreset[];
  selectedCountry: string;
  isLoading: boolean;
}

export function OrgInfoForm({
  register,
  setValue,
  watch,
  errors,
  countryPresets,
  selectedCountry,
  isLoading,
}: OrgInfoFormProps) {
  return (
    <>
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
        <Label htmlFor="orgName">Organization Name *</Label>
        <Input
          id="orgName"
          {...register("orgName")}
          placeholder="e.g., Springfield High School"
          aria-invalid={!!errors.orgName}
          aria-describedby={errors.orgName ? "orgName-error" : undefined}
        />
        {errors.orgName && (
          <Box component="p" id="orgName-error" sx={{ fontSize: '0.875rem', color: 'error.main' }}>
            {errors.orgName.message}
          </Box>
        )}
      </Box>

      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
        <Label htmlFor="slug">School URL (Slug) *</Label>
        <Box sx={{ display: 'flex', alignItems: 'center' }}>
          <Box component="span" sx={{ fontSize: '0.875rem', color: 'text.secondary', mr: 0.5 }}>brightpath.africa/</Box>
          <Input
            id="slug"
            {...register("slug")}
            placeholder="school-name"
            sx={{ fontFamily: 'monospace', fontSize: '0.875rem' }}
            aria-invalid={!!errors.slug}
          />
        </Box>
        {errors.slug && (
          <Box component="p" sx={{ fontSize: '0.875rem', color: 'error.main' }}>{errors.slug.message}</Box>
        )}
        <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
          This will be your unique address on BrightPath
        </Box>
      </Box>

      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
        <Label htmlFor="countryPresetId">Country *</Label>
        <Select
          value={selectedCountry || ""}
          onValueChange={(value: string) => {
            setValue("countryPresetId", value);
          }}
          disabled={isLoading || countryPresets.length === 0}
        >
          <SelectTrigger
            id="countryPresetId"
            aria-invalid={!!errors.countryPresetId}
          >
            <SelectValue
              placeholder={
                isLoading ? "Loading countries..." : "Select your country"
              }
            />
          </SelectTrigger>
          <SelectContent>
            {countryPresets.length === 0 ? (
              <Box sx={{ px: 1, py: 0.75, fontSize: '0.875rem', color: 'text.secondary' }}>
                No countries available
              </Box>
            ) : (
              countryPresets.map((preset) => (
                <SelectItem key={preset.id} value={preset.id}>
                  {preset.name}
                </SelectItem>
              ))
            )}
          </SelectContent>
        </Select>
        {errors.countryPresetId && (
          <Box component="p" sx={{ fontSize: '0.875rem', color: 'error.main' }}>
            {errors.countryPresetId.message}
          </Box>
        )}
        <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
          Sets currency, education system, and format defaults
        </Box>
      </Box>

      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
        <Label htmlFor="currency">Currency *</Label>
        <Select
          value={watch("currency") || ""}
          onValueChange={(value) => setValue("currency", value)}
        >
          <SelectTrigger id="currency">
            <SelectValue placeholder="Select currency" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="KES">KES - Kenyan Shilling</SelectItem>
            <SelectItem value="UGX">UGX - Ugandan Shilling</SelectItem>
            <SelectItem value="TZS">TZS - Tanzanian Shilling</SelectItem>
            <SelectItem value="RWF">RWF - Rwandan Franc</SelectItem>
            <SelectItem value="NGN">NGN - Nigerian Naira</SelectItem>
            <SelectItem value="ZAR">ZAR - South African Rand</SelectItem>
            <SelectItem value="EGP">EGP - Egyptian Pound</SelectItem>
            <SelectItem value="GHS">GHS - Ghanaian Cedi</SelectItem>
          </SelectContent>
        </Select>
        {errors.currency && (
          <Box component="p" sx={{ fontSize: '0.875rem', color: 'error.main' }}>{errors.currency.message}</Box>
        )}
      </Box>

      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
        <Label htmlFor="timezone">Timezone *</Label>
        <Select
          value={watch("timezone") ?? undefined}
          onValueChange={(value: string) => {
            setValue("timezone", value);
          }}
        >
          <SelectTrigger id="timezone">
            <SelectValue placeholder="Select timezone" />
          </SelectTrigger>
          <SelectContent>
            {TIMEZONES.map((tz) => (
              <SelectItem key={tz.value} value={tz.value}>
                {tz.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
          Auto-detected from your device
        </Box>
      </Box>

      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
        <Label htmlFor="locale">Language / Locale *</Label>
        <Select
          value={watch("locale") ?? undefined}
          onValueChange={(value: string) => {
            setValue("locale", value);
          }}
        >
          <SelectTrigger id="locale">
            <SelectValue placeholder="Select language" />
          </SelectTrigger>
          <SelectContent>
            {LOCALES.map((locale) => (
              <SelectItem key={locale.value} value={locale.value}>
                {locale.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </Box>
    </>
  );
}
