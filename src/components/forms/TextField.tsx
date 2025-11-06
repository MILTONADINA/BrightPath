import { forwardRef } from "react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";

interface TextFieldProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label: string;
  error?: string;
  hint?: string;
  required?: boolean;
}

export const TextField = forwardRef<HTMLInputElement, TextFieldProps>(
  ({ label, error, hint, required, className, ...props }, ref) => {
    return (
      <div className="space-y-2.5 sm:space-y-2">
        <Label htmlFor={props.id} className="text-base sm:text-sm font-medium">
          {label}
          {required && <span className="text-destructive ml-1">*</span>}
        </Label>
        <Input
          ref={ref}
          className={cn(
            "h-12 sm:h-10 text-base sm:text-sm touch-manipulation",
            error && "border-destructive focus-visible:ring-destructive",
            className
          )}
          aria-invalid={!!error}
          aria-describedby={error ? `${props.id}-error` : hint ? `${props.id}-hint` : undefined}
          {...props}
        />
        {hint && !error && (
          <p id={`${props.id}-hint`} className="text-sm sm:text-xs text-muted-foreground">
            {hint}
          </p>
        )}
        {error && (
          <p
            id={`${props.id}-error`}
            className="text-sm sm:text-xs text-destructive font-medium"
            role="alert"
            aria-live="polite"
            aria-atomic="true"
          >
            {error}
          </p>
        )}
      </div>
    );
  }
);

TextField.displayName = "TextField";
