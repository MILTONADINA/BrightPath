/**
 * CurrencyInput Component
 * Locale-aware currency formatting for African markets
 */

import { forwardRef, useState, useEffect, useCallback } from "react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Box } from "@mui/material";
import { formatExactMoneyForDisplay } from "@/lib/exact-money-display";

// Default to Kenyan Shilling, but can be configured
const DEFAULT_CURRENCY = "KES";
const DEFAULT_LOCALE = "en-KE";

interface CurrencyInputProps extends Omit<React.ComponentProps<"input">, "type" | "value" | "onChange"> {
  label?: string;
  value: string;
  onChange: (value: string) => void;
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
    const formatValue = useCallback((val: string): string => {
      const parts = new Intl.NumberFormat(locale).formatToParts(1000.1);
      const groupSeparator = parts.find((part) => part.type === "group")?.value ?? ",";
      const decimalSeparator = parts.find((part) => part.type === "decimal")?.value ?? ".";
      return formatExactMoneyForDisplay(val, {
        groupSeparator,
        decimalSeparator,
      }) ?? "";
    }, [locale]);

    // Keep the edit value in the exact decimal-string domain. Grouping is a
    // display concern; callbacks must never receive an IEEE-754 money value.
    const parseValue = (str: string): string => {
      const decimalSeparator = new Intl.NumberFormat(locale)
        .formatToParts(1.1)
        .find((part) => part.type === "decimal")?.value ?? ".";
      const normalized = str.replace(decimalSeparator, ".").replace(/[^\d.]/g, "");
      return /^\d*(?:\.\d{0,2})?$/.test(normalized) ? normalized : displayValue;
    };

    useEffect(() => {
      setDisplayValue(formatValue(value));
    }, [value, formatValue]);

    const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
      const inputValue = e.target.value;
      setDisplayValue(inputValue);
      onChange(parseValue(inputValue));
    };

    const handleBlur = () => {
      const exactValue = parseValue(displayValue);
      setDisplayValue(formatValue(exactValue));
    };

    return (
      <Box sx={{ display: "flex", flexDirection: "column", gap: 1 }}>
        {label && <Label htmlFor={id}>{label}</Label>}
        <Box sx={{ position: "relative" }}>
          {showSymbol && (
            <Box
              component="span"
              sx={{
                position: "absolute",
                left: 12,
                top: "50%",
                transform: "translateY(-50%)",
                color: "text.secondary",
              }}
            >
              {currency === "KES" ? "KES" : currency}
            </Box>
          )}
          <Input
            ref={ref}
            id={id}
            type="text"
            inputMode="decimal"
            value={displayValue}
            onChange={handleChange}
            onBlur={handleBlur}
            className={className}
            sx={{
              ...(showSymbol && { pl: 6 }),
              minHeight: { xs: 48, sm: 40 },
              ...(error && { borderColor: "error.main" }),
            }}
            aria-invalid={error ? "true" : "false"}
            aria-describedby={error ? `${id}-error` : undefined}
            {...props}
          />
        </Box>
        {error && (
          <Box component="p" id={`${id}-error`} sx={{ fontSize: "0.875rem", color: "error.main" }} role="alert">
            {error}
          </Box>
        )}
      </Box>
    );
  }
);
CurrencyInput.displayName = "CurrencyInput";
