import { forwardRef } from "react";
import Box from "@mui/material/Box";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
interface TextFieldProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label: string;
  error?: string;
  hint?: string;
  required?: boolean;
}

export const TextField = forwardRef<HTMLInputElement, TextFieldProps>(
  ({ label, error, hint, required, className, ...props }, ref) => {
    return (
      <Box sx={{ display: { sm: 'flex' }, flexDirection: { sm: 'column' }, gap: { sm: 1 } }}>
        <Label htmlFor={props.id} sx={{ fontSize: { sm: '0.875rem' }, fontWeight: 500 }}>
          {label}
          {required && <Box component="span" sx={{ color: 'error.main', ml: 0.5 }}>*</Box>}
        </Label>
        <Input
          ref={ref}
          className={className}
          aria-invalid={!!error}
          aria-required={required || undefined}
          aria-describedby={error ? `${props.id}-error` : hint ? `${props.id}-hint` : undefined}
          {...props}
        />
        {hint && !error && (
          <Box component="p" id={`${props.id}-hint`} sx={{ fontSize: '0.875rem', '@media (max-width:639px)': { fontSize: '0.75rem' } ,  color: 'text.secondary' }}>
            {hint}
          </Box>
        )}
        {error && (
          <Box
            component="p"
            id={`${props.id}-error`}
            sx={{ fontSize: '0.875rem', fontWeight: 500, '@media (max-width:639px)': { fontSize: '0.75rem' } ,  color: 'error.main' }}
            role="alert"
            aria-live="polite"
            aria-atomic="true"
          >
            {error}
          </Box>
        )}
      </Box>
    );
  }
);

TextField.displayName = "TextField";
