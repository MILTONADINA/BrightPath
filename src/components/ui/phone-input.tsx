/**
 * PhoneInput Component
 * Unified phone input with country codes for African markets
 */

import { forwardRef, useState } from "react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { cn } from "@/lib/utils";

// African country codes (common ones)
const COUNTRY_CODES = [
  { code: "+254", country: "KE", name: "Kenya" },
  { code: "+255", country: "TZ", name: "Tanzania" },
  { code: "+256", country: "UG", name: "Uganda" },
  { code: "+250", country: "RW", name: "Rwanda" },
  { code: "+233", country: "GH", name: "Ghana" },
  { code: "+234", country: "NG", name: "Nigeria" },
  { code: "+27", country: "ZA", name: "South Africa" },
  { code: "+260", country: "ZM", name: "Zambia" },
  { code: "+265", country: "MW", name: "Malawi" },
  { code: "+251", country: "ET", name: "Ethiopia" },
] as const;

interface PhoneInputProps extends Omit<React.ComponentProps<"input">, "type"> {
  label?: string;
  countryCode?: string;
  onCountryCodeChange?: (code: string) => void;
  error?: string;
}

export const PhoneInput = forwardRef<HTMLInputElement, PhoneInputProps>(
  ({ label, countryCode = "+254", onCountryCodeChange, error, className, ...props }, ref) => {
    const [selectedCode, setSelectedCode] = useState(countryCode);

    const handleCodeChange = (code: string) => {
      setSelectedCode(code);
      onCountryCodeChange?.(code);
    };

    return (
      <div className="space-y-2">
        {label && <Label htmlFor={props.id}>{label}</Label>}
        <div className="flex gap-2">
          <Select value={selectedCode} onValueChange={handleCodeChange}>
            <SelectTrigger className="w-[120px] min-h-[48px] sm:min-h-[44px] touch-manipulation">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {COUNTRY_CODES.map((country) => (
                <SelectItem key={country.code} value={country.code}>
                  {country.code} {country.country}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Input
            ref={ref}
            type="tel"
            className={cn(
              "flex-1 min-h-[48px] sm:min-h-[44px] touch-manipulation",
              error && "border-destructive",
              className
            )}
            placeholder="Phone number"
            aria-invalid={error ? "true" : "false"}
            aria-describedby={error ? `${props.id}-error` : undefined}
            {...props}
          />
        </div>
        {error && (
          <p id={`${props.id}-error`} className="text-sm text-destructive" role="alert">
            {error}
          </p>
        )}
      </div>
    );
  }
);
PhoneInput.displayName = "PhoneInput";

