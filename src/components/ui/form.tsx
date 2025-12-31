/**
 * Form Components
 * Migrated from Chakra UI to MUI
 */

import FormControl from "@mui/material/FormControl";
import FormLabel from "@mui/material/FormLabel";
import FormHelperText from "@mui/material/FormHelperText";
import Box from "@mui/material/Box";
import * as React from "react";
import { Controller } from "react-hook-form";

export const Form = ({ children, ...props }: { children: React.ReactNode; onSubmit?: React.FormEventHandler<HTMLFormElement> }) => (
  <form {...props}>{children}</form>
);

export const FormField = Controller;

export const FormItem = ({ children, className, ...props }: { children: React.ReactNode; className?: string }) => (
  <FormControl fullWidth className={className} sx={{ mb: 2 }} {...props}>
    {children}
  </FormControl>
);

export { FormLabel, FormControl };

export const FormDescription = ({ children, className, ...props }: { children: React.ReactNode; className?: string }) => (
  <FormHelperText className={className} {...props}>
    {children}
  </FormHelperText>
);

// Custom FormMessage with role="alert" for accessibility
export const FormMessage = React.forwardRef<HTMLDivElement, { children?: React.ReactNode; className?: string }>(
  ({ children, className, ...props }, ref) => {
    if (!children) return null;

    return (
      <Box role="alert" aria-live="assertive" ref={ref} className={className} {...props}>
        <FormHelperText error>
          {children}
        </FormHelperText>
      </Box>
    );
  }
);

FormMessage.displayName = "FormMessage";
