import { getCurrencyForCountry, getCountryPreset, getTimezoneForCountry } from "@/lib/constants/countryMappings";
import Box from "@mui/material/Box";
import TextField from "@mui/material/TextField";
import MenuItem from "@mui/material/MenuItem";
import Typography from "@mui/material/Typography";
import type { SignupFormData } from "./hooks/useSchoolAdminSignup";

interface SchoolAdminSignupSchoolInfoProps {
  formData: SignupFormData;
  setFormData: React.Dispatch<React.SetStateAction<SignupFormData>>;
  errors: Record<string, string>;
}

const SCHOOL_TYPES = [
  { value: "primary", label: "Primary" },
  { value: "secondary", label: "Secondary" },
  { value: "tertiary", label: "Tertiary/College" },
  { value: "vocational", label: "Vocational" },
  { value: "other", label: "Other" },
];

const COUNTRIES = [
  { code: "DZ", name: "Algeria" },
  { code: "AO", name: "Angola" },
  { code: "BJ", name: "Benin" },
  { code: "BW", name: "Botswana" },
  { code: "BF", name: "Burkina Faso" },
  { code: "BI", name: "Burundi" },
  { code: "CV", name: "Cabo Verde" },
  { code: "CM", name: "Cameroon" },
  { code: "CF", name: "Central African Republic" },
  { code: "TD", name: "Chad" },
  { code: "KM", name: "Comoros" },
  { code: "CG", name: "Congo" },
  { code: "CD", name: "Congo (DRC)" },
  { code: "CI", name: "Cote d'Ivoire" },
  { code: "DJ", name: "Djibouti" },
  { code: "EG", name: "Egypt" },
  { code: "GQ", name: "Equatorial Guinea" },
  { code: "ER", name: "Eritrea" },
  { code: "SZ", name: "Eswatini" },
  { code: "ET", name: "Ethiopia" },
  { code: "GA", name: "Gabon" },
  { code: "GM", name: "Gambia" },
  { code: "GH", name: "Ghana" },
  { code: "GN", name: "Guinea" },
  { code: "GW", name: "Guinea-Bissau" },
  { code: "KE", name: "Kenya" },
  { code: "LS", name: "Lesotho" },
  { code: "LR", name: "Liberia" },
  { code: "LY", name: "Libya" },
  { code: "MG", name: "Madagascar" },
  { code: "MW", name: "Malawi" },
  { code: "ML", name: "Mali" },
  { code: "MR", name: "Mauritania" },
  { code: "MU", name: "Mauritius" },
  { code: "MA", name: "Morocco" },
  { code: "MZ", name: "Mozambique" },
  { code: "NA", name: "Namibia" },
  { code: "NE", name: "Niger" },
  { code: "NG", name: "Nigeria" },
  { code: "RW", name: "Rwanda" },
  { code: "ST", name: "Sao Tome and Principe" },
  { code: "SN", name: "Senegal" },
  { code: "SC", name: "Seychelles" },
  { code: "SL", name: "Sierra Leone" },
  { code: "SO", name: "Somalia" },
  { code: "ZA", name: "South Africa" },
  { code: "SS", name: "South Sudan" },
  { code: "SD", name: "Sudan" },
  { code: "TZ", name: "Tanzania" },
  { code: "TG", name: "Togo" },
  { code: "TN", name: "Tunisia" },
  { code: "UG", name: "Uganda" },
  { code: "ZM", name: "Zambia" },
  { code: "ZW", name: "Zimbabwe" },
];

export function SchoolAdminSignupSchoolInfo({
  formData,
  setFormData,
  errors,
}: SchoolAdminSignupSchoolInfoProps) {
  return (
    <>
      <TextField
        id="schoolName"
        label="School name"
        placeholder="Green Valley High School"
        value={formData.schoolName}
        onChange={(e) =>
          setFormData({ ...formData, schoolName: e.target.value })
        }
        error={!!errors.schoolName}
        helperText={errors.schoolName}
        required
        fullWidth
        size="small"
      />

      <Box
        sx={{
          display: "grid",
          gridTemplateColumns: { xs: "1fr", sm: "1fr 1fr" },
          gap: 2,
        }}
      >
        <TextField
          id="schoolType"
          label="School Type"
          select
          value={formData.schoolType}
          onChange={(e) =>
            setFormData({ ...formData, schoolType: e.target.value })
          }
          error={!!errors.schoolType}
          helperText={errors.schoolType}
          required
          fullWidth
          size="small"
        >
          <MenuItem value="" disabled>
            Select type
          </MenuItem>
          {SCHOOL_TYPES.map((t) => (
            <MenuItem key={t.value} value={t.value}>
              {t.label}
            </MenuItem>
          ))}
        </TextField>

        <TextField
          id="country"
          label="Country"
          select
          value={formData.country}
          onChange={(e) =>
            setFormData({ ...formData, country: e.target.value })
          }
          error={!!errors.country}
          helperText={errors.country}
          required
          fullWidth
          size="small"
          SelectProps={{
            MenuProps: { PaperProps: { sx: { maxHeight: 300 } } },
          }}
        >
          <MenuItem value="" disabled>
            Select country
          </MenuItem>
          {COUNTRIES.map((c) => (
            <MenuItem key={c.code} value={c.code}>
              {c.name}
            </MenuItem>
          ))}
        </TextField>
      </Box>

      {/* Currency & Timezone auto-populated from selected country */}
      {formData.country && (
        <Box
          sx={{
            p: 1.5,
            borderRadius: 1,
            border: 1,
            borderColor: "divider",
            bgcolor: "action.hover",
          }}
        >
          <Box
            sx={{
              display: "grid",
              gridTemplateColumns: "1fr 1fr",
              gap: 1.5,
            }}
          >
            <Box>
              <Typography variant="caption" color="text.secondary">
                Currency
              </Typography>
              <Typography variant="body2" sx={{ fontWeight: 600, color: "primary.main" }}>
                {getCurrencyForCountry(formData.country)}
              </Typography>
            </Box>
            <Box>
              <Typography variant="caption" color="text.secondary">
                Timezone
              </Typography>
              <Typography variant="body2" sx={{ fontWeight: 500 }}>
                {getTimezoneForCountry(formData.country)}
              </Typography>
            </Box>
          </Box>
          <Typography
            variant="caption"
            color="text.secondary"
            sx={{ display: "block", mt: 1, pt: 1, borderTop: 1, borderColor: "divider" }}
          >
            Auto-detected: {getCountryPreset(formData.country)?.name}
          </Typography>
        </Box>
      )}
    </>
  );
}
