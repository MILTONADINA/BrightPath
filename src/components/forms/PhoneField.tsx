import { forwardRef, useState } from "react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { cn } from "@/lib/utils";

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
      <div className="space-y-2.5 sm:space-y-2">
        <Label htmlFor={props.id} className="text-base sm:text-sm font-medium">
          {label}
          {required && <span className="text-destructive ml-1">*</span>}
        </Label>
        <div className="flex gap-2 sm:gap-2">
          <Select value={country} onValueChange={handleCountryChange}>
            <SelectTrigger className="w-[160px] sm:w-[140px]">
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
            className={cn(
              "flex-1 h-12 sm:h-10 text-base sm:text-sm touch-manipulation",
              error && "border-destructive focus-visible:ring-destructive",
              className
            )}
            aria-invalid={!!error}
            aria-describedby={error ? `${props.id}-error` : hint ? `${props.id}-hint` : undefined}
            {...props}
          />
        </div>
        {hint && !error && (
          <p id={`${props.id}-hint`} className="text-sm sm:text-xs text-muted-foreground">
            {hint}
          </p>
        )}
        {error && (
          <p id={`${props.id}-error`} className="text-sm sm:text-xs text-destructive">
            {error}
          </p>
        )}
      </div>
    );
  }
);

PhoneField.displayName = "PhoneField";
