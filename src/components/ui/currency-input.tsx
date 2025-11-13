/**
 * CurrencyInput Component
 * Locale-aware currency formatting for African markets
 */

import { forwardRef, useState, useEffect, useCallback } from "react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";

// Default to Kenyan Shilling, but can be configured
const DEFAULT_CURRENCY = "KES";
const DEFAULT_LOCALE = "en-KE";

interface CurrencyInputProps extends Omit<React.ComponentProps<"input">, "type" | "value" | "onChange"> {
  label?: string;
  value: number | string;
  onChange: (value: number) => void;
  currency?: string;
  locale?: string;
  error?: string;
  showSymbol?: boolean;
}

export const CurrencyInput = forwardRef<HTMLInputElement, CurrencyInputProps>(
  (
    {
      label,
      value,
      onChange,
      currency = DEFAULT_CURRENCY,
      locale = DEFAULT_LOCALE,
      error,
      showSymbol = true,
      className,
      id,
      ...props
    },
    ref
  ) => {
    const [displayValue, setDisplayValue] = useState<string>("");

    // Format number for display
    const formatValue = useCallback((val: number | string): string => {
      const num = typeof val === "string" ? parseFloat(val) || 0 : val;
      if (isNaN(num)) return "";
      return new Intl.NumberFormat(locale, {
        style: "decimal",
        minimumFractionDigits: 0,
        maximumFractionDigits: 2,
      }).format(num);
    }, [locale]);

    // Parse display value to number
    const parseValue = (str: string): number => {
      // Remove all non-digit characters except decimal point
      const cleaned = str.replace(/[^\d.]/g, "");
      const num = parseFloat(cleaned) || 0;
      return isNaN(num) ? 0 : num;
    };

    useEffect(() => {
      if (typeof value === "number") {
        setDisplayValue(formatValue(value));
      }
    }, [value, formatValue]);

    const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
      const inputValue = e.target.value;
      setDisplayValue(inputValue);
      const numValue = parseValue(inputValue);
      onChange(numValue);
    };

    const handleBlur = () => {
      const numValue = parseValue(displayValue);
      setDisplayValue(formatValue(numValue));
    };

    return (
      <div className="space-y-2">
        {label && <Label htmlFor={id}>{label}</Label>}
        <div className="relative">
          {showSymbol && (
            <span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">
              {currency === "KES" ? "KES" : currency}
            </span>
          )}
          <Input
            ref={ref}
            id={id}
            type="text"
            inputMode="decimal"
            value={displayValue}
            onChange={handleChange}
            onBlur={handleBlur}
            className={cn(
              showSymbol && "pl-12",
              "min-h-[48px] sm:min-h-[44px] touch-manipulation",
              error && "border-destructive",
              className
            )}
            aria-invalid={error ? "true" : "false"}
            aria-describedby={error ? `${id}-error` : undefined}
            {...props}
          />
        </div>
        {error && (
          <p id={`${id}-error`} className="text-sm text-destructive" role="alert">
            {error}
          </p>
        )}
      </div>
    );
  }
);
CurrencyInput.displayName = "CurrencyInput";

