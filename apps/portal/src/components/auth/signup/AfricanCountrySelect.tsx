/**
 * African Country Select
 * Select dropdown with all 54 African countries + auto-detected currency/timezone
 */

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

interface AfricanCountrySelectProps {
  value: string;
  onChange: (value: string) => void;
  error?: string;
}

export function AfricanCountrySelect({ value, onChange, error }: AfricanCountrySelectProps) {
  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
      <Label htmlFor="country">Country *</Label>
      <Select value={value} onValueChange={onChange}>
        <SelectTrigger id="country" sx={{ height: { sm: 48 } }}>
          <SelectValue placeholder="Select country" />
        </SelectTrigger>
        <SelectContent sx={{ maxHeight: '300px' }}>
          <SelectItem value="DZ">Algeria</SelectItem>
          <SelectItem value="AO">Angola</SelectItem>
          <SelectItem value="BJ">Benin</SelectItem>
          <SelectItem value="BW">Botswana</SelectItem>
          <SelectItem value="BF">Burkina Faso</SelectItem>
          <SelectItem value="BI">Burundi</SelectItem>
          <SelectItem value="CV">Cabo Verde</SelectItem>
          <SelectItem value="CM">Cameroon</SelectItem>
          <SelectItem value="CF">Central African Republic</SelectItem>
          <SelectItem value="TD">Chad</SelectItem>
          <SelectItem value="KM">Comoros</SelectItem>
          <SelectItem value="CG">Congo</SelectItem>
          <SelectItem value="CD">Congo (DRC)</SelectItem>
          <SelectItem value="CI">Côte d'Ivoire</SelectItem>
          <SelectItem value="DJ">Djibouti</SelectItem>
          <SelectItem value="EG">Egypt</SelectItem>
          <SelectItem value="GQ">Equatorial Guinea</SelectItem>
          <SelectItem value="ER">Eritrea</SelectItem>
          <SelectItem value="SZ">Eswatini</SelectItem>
          <SelectItem value="ET">Ethiopia</SelectItem>
          <SelectItem value="GA">Gabon</SelectItem>
          <SelectItem value="GM">Gambia</SelectItem>
          <SelectItem value="GH">Ghana</SelectItem>
          <SelectItem value="GN">Guinea</SelectItem>
          <SelectItem value="GW">Guinea-Bissau</SelectItem>
          <SelectItem value="KE">Kenya</SelectItem>
          <SelectItem value="LS">Lesotho</SelectItem>
          <SelectItem value="LR">Liberia</SelectItem>
          <SelectItem value="LY">Libya</SelectItem>
          <SelectItem value="MG">Madagascar</SelectItem>
          <SelectItem value="MW">Malawi</SelectItem>
          <SelectItem value="ML">Mali</SelectItem>
          <SelectItem value="MR">Mauritania</SelectItem>
          <SelectItem value="MU">Mauritius</SelectItem>
          <SelectItem value="MA">Morocco</SelectItem>
          <SelectItem value="MZ">Mozambique</SelectItem>
          <SelectItem value="NA">Namibia</SelectItem>
          <SelectItem value="NE">Niger</SelectItem>
          <SelectItem value="NG">Nigeria</SelectItem>
          <SelectItem value="RW">Rwanda</SelectItem>
          <SelectItem value="ST">São Tomé and Príncipe</SelectItem>
          <SelectItem value="SN">Senegal</SelectItem>
          <SelectItem value="SC">Seychelles</SelectItem>
          <SelectItem value="SL">Sierra Leone</SelectItem>
          <SelectItem value="SO">Somalia</SelectItem>
          <SelectItem value="ZA">South Africa</SelectItem>
          <SelectItem value="SS">South Sudan</SelectItem>
          <SelectItem value="SD">Sudan</SelectItem>
          <SelectItem value="TZ">Tanzania</SelectItem>
          <SelectItem value="TG">Togo</SelectItem>
          <SelectItem value="TN">Tunisia</SelectItem>
          <SelectItem value="UG">Uganda</SelectItem>
          <SelectItem value="ZM">Zambia</SelectItem>
          <SelectItem value="ZW">Zimbabwe</SelectItem>
        </SelectContent>
      </Select>
      {error && (
        <Box component="p" sx={{ fontSize: { sm: '0.875rem' }, color: 'error.main' }}>
          {error}
        </Box>
      )}
      {value && (
        <Box sx={{ mt: { sm: 1.5 }, p: { sm: 1.5 }, borderRadius: 1, border: 1, borderColor: 'divider', bgcolor: 'action.hover' }}>
          <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: { sm: 1.5 } }}>
            <div>
              <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>Currency</Box>
              <Box component="p" sx={{ fontSize: { sm: '1rem' }, fontWeight: 600, color: 'primary.main' }}>
                {getCurrencyForCountry(value)}
              </Box>
            </div>
            <div>
              <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>Timezone</Box>
              <Box component="p" sx={{ fontSize: { sm: '0.875rem' }, fontWeight: 500, color: 'text.primary' }}>
                {getTimezoneForCountry(value)}
              </Box>
            </div>
          </Box>
          <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary', mt: 1, pt: 1, borderTop: 1, borderColor: 'divider' }}>
            Auto-detected: {getCountryPreset(value)?.name}
          </Box>
        </Box>
      )}
    </Box>
  );
}
