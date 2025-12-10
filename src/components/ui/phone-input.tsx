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
import { cn } from "@/lib/utils";
import { useCountries } from "@/hooks/use-countries";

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
      <div className="space-y-2">
        {label && <Label htmlFor={props.id}>{label}</Label>}
        <div className="flex gap-2">
          <Select value={selectedCode} onValueChange={handleCodeChange}>
            <SelectTrigger className="w-[120px] min-h-[48px] sm:min-h-[44px] touch-manipulation">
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
          <p
            id={`${props.id}-error`}
            className="text-sm text-destructive"
            role="alert"
          >
            {error}
          </p>
        )}
      </div>
    );
  }
);
PhoneInput.displayName = "PhoneInput";
