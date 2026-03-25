import { forwardRef } from "react";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import CalendarTodayIcon from "@mui/icons-material/CalendarToday";
import { format } from "date-fns";
import { Label } from "@/components/ui/label";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
interface DateFieldProps {
  label: string;
  value?: Date;
  onChange?: (date: Date | undefined) => void;
  error?: string;
  hint?: string;
  required?: boolean;
  disabled?: boolean;
  disablePast?: boolean;
  disableFuture?: boolean;
  id?: string;
  placeholder?: string;
}

export const DateField = forwardRef<HTMLButtonElement, DateFieldProps>(
  (
    {
      label,
      value,
      onChange,
      error,
      hint,
      required,
      disabled,
      disablePast,
      disableFuture,
      id,
      placeholder = "Pick a date",
    },
    ref
  ) => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const isDateDisabled = (date: Date) => {
      if (disablePast && date < today) return true;
      if (disableFuture && date > today) return true;
      return false;
    };

    return (
      <Box sx={{ display: { sm: 'flex' }, flexDirection: { sm: 'column' }, gap: { sm: 1 } }}>
        <Label htmlFor={id} sx={{ fontSize: { sm: '0.875rem' }, fontWeight: 500 }}>
          {label}
          {required && <Box component="span" sx={{ color: 'error.main', ml: 0.5 }}>*</Box>}
        </Label>
        <Popover>
          <PopoverTrigger>
            <Button
              ref={ref}
              id={id}
              variant="outlined"
              disabled={disabled}
              sx={{
                width: '100%',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'flex-start',
                textAlign: 'left',
                fontWeight: 400,
                height: { xs: 48, sm: 40 },
                fontSize: { xs: '1rem', sm: '0.875rem' },
                textTransform: 'none',
                color: 'text.primary',
              }}
              aria-invalid={!!error}
              aria-describedby={error ? `${id}-error` : hint ? `${id}-hint` : undefined}
              aria-haspopup="dialog"
            >
              <CalendarTodayIcon sx={{ mr: 1, height: { sm: 16 }, width: { sm: 16 } }} aria-hidden="true" />
              {value ? format(value, "PPP") : <Box component="span" sx={{ fontSize: { sm: '0.875rem' } }}>{placeholder}</Box>}
            </Button>
          </PopoverTrigger>
          <PopoverContent
            sx={{ width: 'auto', p: 0 }}
            aria-label={`${label} calendar`}
          >
            <Calendar
              mode="single"
              selected={value}
              onSelect={onChange}
              disabled={isDateDisabled}
              initialFocus
              sx={{ p: { sm: 1.5 } }}
            />
          </PopoverContent>
        </Popover>
        {hint && !error && (
          <Box component="p" id={`${id}-hint`} sx={{ fontSize: '0.875rem', '@media (max-width:639px)': { fontSize: '0.75rem' } ,  color: 'text.secondary' }}>
            {hint}
          </Box>
        )}
        {error && (
          <Box component="p" id={`${id}-error`} sx={{ fontSize: '0.875rem', '@media (max-width:639px)': { fontSize: '0.75rem' } ,  color: 'error.main' }}>
            {error}
          </Box>
        )}
      </Box>
    );
  }
);

DateField.displayName = "DateField";
