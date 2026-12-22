import { forwardRef, useState } from "react";
import Box from "@mui/material/Box";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
interface PhoneFieldProps extends Omit<React.InputHTMLAttributes<HTMLInputElement>, 'onChange'> {
  label: string;
  error?: string;
  hint?: string;
  required?: boolean;
  onValueChange?: (value: { country: string; number: string; full: string }) => void;
  defaultCountry?: string;
}

const COUNTRIES = [
  { code: "KE", dial: "+254", name: "Kenya", format: "7XX XXX XXX" },
  { code: "UG", dial: "+256", name: "Uganda", format: "7XX XXX XXX" },
  { code: "TZ", dial: "+255", name: "Tanzania", format: "7XX XXX XXX" },
  { code: "NG", dial: "+234", name: "Nigeria", format: "XXX XXX XXXX" },
  { code: "ZA", dial: "+27", name: "South Africa", format: "XX XXX XXXX" },
  { code: "GH", dial: "+233", name: "Ghana", format: "XX XXX XXXX" },
  { code: "RW", dial: "+250", name: "Rwanda", format: "7XX XXX XXX" },
  { code: "EG", dial: "+20", name: "Egypt", format: "XXX XXX XXXX" },
];

export const PhoneField = forwardRef<HTMLInputElement, PhoneFieldProps>(
  ({ label, error, hint, required, onValueChange, defaultCountry = "KE", className, ...props }, ref) => {
    const [country, setCountry] = useState(defaultCountry);
    const [number, setNumber] = useState("");

    const selectedCountry = COUNTRIES.find(c => c.code === country) || COUNTRIES[0];

    const handleNumberChange = (e: React.ChangeEvent<HTMLInputElement>) => {
      const value = e.target.value.replace(/\D/g, '');
      setNumber(value);
      onValueChange?.({
        country,
        number: value,
        full: `${selectedCountry.dial}${value}`
      });
    };

    const handleCountryChange = (newCountry: string) => {
      setCountry(newCountry);
      const newSelectedCountry = COUNTRIES.find(c => c.code === newCountry) || COUNTRIES[0];
      onValueChange?.({
        country: newCountry,
        number,
        full: `${newSelectedCountry.dial}${number}`
      });
    };

    return (
      <Box sx={{ display: { sm: 'flex' }, flexDirection: { sm: 'column' }, gap: { sm: 1 } }}>
        <Label htmlFor={props.id} sx={{ fontSize: { sm: '0.875rem' }, fontWeight: 500 }}>
          {label}
          {required && <Box component="span" sx={{ color: 'error.main', ml: 0.5 }}>*</Box>}
        </Label>
        <Box sx={{ display: 'flex', gap: 1 }}>
          <Select value={country} onValueChange={handleCountryChange}>
            <SelectTrigger sx={{ width: { sm: '140px' } }}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {COUNTRIES.map((c) => (
                <SelectItem key={c.code} value={c.code}>
                  {c.dial} {c.code}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Input
            ref={ref}
            type="tel"
            value={number}
            onChange={handleNumberChange}
            placeholder={selectedCountry.format}
            className={className}
            aria-invalid={!!error}
            aria-required={required || undefined}
            aria-describedby={error ? `${props.id}-error` : hint ? `${props.id}-hint` : undefined}
            {...props}
          />
        </Box>
        {hint && !error && (
          <Box component="p" id={`${props.id}-hint`} sx={{ fontSize: '0.875rem', '@media (max-width:639px)': { fontSize: '0.75rem' } ,  color: 'text.secondary' }}>
            {hint}
          </Box>
        )}
        {error && (
          <Box component="p" id={`${props.id}-error`} sx={{ fontSize: '0.875rem', '@media (max-width:639px)': { fontSize: '0.75rem' } ,  color: 'error.main' }}>
            {error}
          </Box>
        )}
      </Box>
    );
  }
);

PhoneField.displayName = "PhoneField";
