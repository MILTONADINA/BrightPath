import { forwardRef, useState } from "react";
import Box from "@mui/material/Box";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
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
      <Box sx={{ display: { sm: 'flex' }, flexDirection: { sm: 'column' }, gap: { sm: 1 } }}>
        <Label htmlFor={props.id} sx={{ fontSize: { sm: '0.875rem' }, fontWeight: 500 }}>
          {label}
          {required && <Box component="span" sx={{ color: 'error.main', ml: 0.5 }}>*</Box>}
        </Label>
        <Box sx={{ display: 'flex', gap: 1 }}>
          <Select value={currency} onValueChange={handleCurrencyChange}>
            <SelectTrigger sx={{ width: { sm: '110px' } }}>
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
          <Box sx={{ position: 'relative', flex: 1 }}>
            <Box component="span" sx={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', fontSize: { xs: '1rem', sm: '0.875rem' } ,  color: 'text.secondary' }}>
              {selectedCurrency.symbol}
            </Box>
            {/* TODO: shadcn/ui Input Tailwind classes required for focus ring and error state tokens */}
            <Input
              ref={ref}
              type="text"
              inputMode="decimal"
              value={amount}
              onChange={handleAmountChange}
              onBlur={handleBlur}
              placeholder="0.00"
              className={className}
              aria-invalid={!!error}
              aria-describedby={error ? `${props.id}-error` : hint ? `${props.id}-hint` : undefined}
              {...props}
            />
          </Box>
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

MoneyField.displayName = "MoneyField";
