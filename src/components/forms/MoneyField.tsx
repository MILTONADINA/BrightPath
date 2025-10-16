import { forwardRef, useState } from "react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { cn } from "@/lib/utils";

interface MoneyFieldProps extends Omit<React.InputHTMLAttributes<HTMLInputElement>, 'onChange'> {
  label: string;
  error?: string;
  hint?: string;
  required?: boolean;
  onValueChange?: (value: { amount: number; currency: string }) => void;
  defaultCurrency?: string;
}

const CURRENCIES = [
  { code: "KES", symbol: "KSh", name: "Kenyan Shilling" },
  { code: "USD", symbol: "$", name: "US Dollar" },
  { code: "EUR", symbol: "€", name: "Euro" },
  { code: "GBP", symbol: "£", name: "British Pound" },
  { code: "UGX", symbol: "USh", name: "Ugandan Shilling" },
  { code: "TZS", symbol: "TSh", name: "Tanzanian Shilling" },
];

export const MoneyField = forwardRef<HTMLInputElement, MoneyFieldProps>(
  ({ label, error, hint, required, onValueChange, defaultCurrency = "KES", className, ...props }, ref) => {
    const [currency, setCurrency] = useState(defaultCurrency);
    const [amount, setAmount] = useState("");

    const selectedCurrency = CURRENCIES.find(c => c.code === currency) || CURRENCIES[0];

    const handleAmountChange = (e: React.ChangeEvent<HTMLInputElement>) => {
      const value = e.target.value;
      // Allow numbers and decimal point
      if (value === "" || /^\d*\.?\d*$/.test(value)) {
        setAmount(value);
        const numericValue = parseFloat(value) || 0;
        onValueChange?.({ amount: numericValue, currency });
      }
    };

    const handleCurrencyChange = (newCurrency: string) => {
      setCurrency(newCurrency);
      const numericValue = parseFloat(amount) || 0;
      onValueChange?.({ amount: numericValue, currency: newCurrency });
    };

    const handleBlur = () => {
      // Format to 2 decimal places on blur
      if (amount && !isNaN(parseFloat(amount))) {
        const formatted = parseFloat(amount).toFixed(2);
        setAmount(formatted);
      }
    };

    return (
      <div className="space-y-2">
        <Label htmlFor={props.id} className="text-sm font-medium">
          {label}
          {required && <span className="text-destructive ml-1">*</span>}
        </Label>
        <div className="flex gap-2">
          <Select value={currency} onValueChange={handleCurrencyChange}>
            <SelectTrigger className="w-[110px]">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {CURRENCIES.map((c) => (
                <SelectItem key={c.code} value={c.code}>
                  {c.symbol} {c.code}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <div className="relative flex-1">
            <span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">
              {selectedCurrency.symbol}
            </span>
            <Input
              ref={ref}
              type="text"
              inputMode="decimal"
              value={amount}
              onChange={handleAmountChange}
              onBlur={handleBlur}
              placeholder="0.00"
              className={cn(
                "pl-8",
                error && "border-destructive focus-visible:ring-destructive",
                className
              )}
              aria-invalid={!!error}
              aria-describedby={error ? `${props.id}-error` : hint ? `${props.id}-hint` : undefined}
              {...props}
            />
          </div>
        </div>
        {hint && !error && (
          <p id={`${props.id}-hint`} className="text-xs text-muted-foreground">
            {hint}
          </p>
        )}
        {error && (
          <p id={`${props.id}-error`} className="text-xs text-destructive">
            {error}
          </p>
        )}
      </div>
    );
  }
);

MoneyField.displayName = "MoneyField";
