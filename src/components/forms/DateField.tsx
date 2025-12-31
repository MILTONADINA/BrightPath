import { forwardRef } from "react";
import CalendarTodayIcon from "@mui/icons-material/CalendarToday";
import { format } from "date-fns";
import { Label } from "@/components/ui/label";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { cn } from "@/lib/utils";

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
      <div className="space-y-2.5 sm:space-y-2">
        <Label htmlFor={id} className="text-base sm:text-sm font-medium">
          {label}
          {required && <span className="text-destructive ml-1">*</span>}
        </Label>
        <Popover>
          <PopoverTrigger>
            <button
              ref={ref}
              id={id}
              type="button"
              disabled={disabled}
              className={cn(
                "w-full inline-flex items-center justify-start text-left font-normal h-12 sm:h-10 text-base sm:text-sm",
                "border border-input bg-background rounded-md px-3 py-2",
                "hover:bg-accent hover:text-accent-foreground",
                "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2",
                "disabled:cursor-not-allowed disabled:opacity-50",
                "touch-manipulation",
                !value && "text-muted-foreground",
                error && "border-destructive focus-visible:ring-destructive"
              )}
              aria-invalid={!!error}
              aria-describedby={error ? `${id}-error` : hint ? `${id}-hint` : undefined}
              aria-haspopup="dialog"
            >
              <CalendarTodayIcon className="mr-2 h-5 w-5 sm:h-4 sm:w-4" aria-hidden="true" />
              {value ? format(value, "PPP") : <span className="text-base sm:text-sm">{placeholder}</span>}
            </button>
          </PopoverTrigger>
          <PopoverContent
            className="w-auto p-0"
            aria-label={`${label} calendar`}
          >
            <Calendar
              mode="single"
              selected={value}
              onSelect={onChange}
              disabled={isDateDisabled}
              initialFocus
              className="p-4 sm:p-3 pointer-events-auto"
            />
          </PopoverContent>
        </Popover>
        {hint && !error && (
          <p id={`${id}-hint`} className="text-sm sm:text-xs text-muted-foreground">
            {hint}
          </p>
        )}
        {error && (
          <p id={`${id}-error`} className="text-sm sm:text-xs text-destructive">
            {error}
          </p>
        )}
      </div>
    );
  }
);

DateField.displayName = "DateField";
