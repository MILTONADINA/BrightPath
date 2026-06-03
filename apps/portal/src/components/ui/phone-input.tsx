/**
 * PhoneInput Component
 * Unified phone input with country codes for African markets
 */

import { forwardRef, useState, useEffect } from "react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useCountries } from "@/hooks/useCountries";
import { Box } from "@mui/material";

interface PhoneInputProps extends Omit<React.ComponentProps<"input">, "type"> {
  label?: string;
  countryCode?: string;
  onCountryCodeChange?: (code: string) => void;
  error?: string;
}

export const PhoneInput = forwardRef<HTMLInputElement, PhoneInputProps>(
  (
    {
      label,
      countryCode = "+254",
      onCountryCodeChange,
      error,
      className,
      ...props
    },
    ref
  ) => {
    const [selectedCode, setSelectedCode] = useState(countryCode);
    const { countries } = useCountries();

    // Reset internal state if prop changes
    useEffect(() => {
      if (countryCode) {
        setSelectedCode(countryCode);
      }
    }, [countryCode]);

    const handleCodeChange = (code: string) => {
      setSelectedCode(code);
      onCountryCodeChange?.(code);
    };

    return (
      <Box sx={{ display: "flex", flexDirection: "column", gap: 1 }}>
        {label && <Label htmlFor={props.id}>{label}</Label>}
        <Box sx={{ display: "flex", gap: 1 }}>
          <Select value={selectedCode} onValueChange={handleCodeChange}>
            <SelectTrigger sx={{ width: 120, minHeight: 48 }}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {countries.map((country) => (
                <SelectItem key={country.code} value={country.phoneCode}>
                  {country.code} {country.phoneCode}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Input
            ref={ref}
            type="tel"
            className={className}
            sx={{
              flex: 1,
              minHeight: 48,
              ...(error && { borderColor: "error.main" }),
            }}
            placeholder="Phone number"
            aria-invalid={error ? "true" : "false"}
            aria-describedby={error ? `${props.id}-error` : undefined}
            {...props}
          />
        </Box>
        {error && (
          <Box
            component="p"
            id={`${props.id}-error`}
            sx={{ fontSize: "0.875rem", color: "error.main" }}
            role="alert"
          >
            {error}
          </Box>
        )}
      </Box>
    );
  }
);
PhoneInput.displayName = "PhoneInput";
