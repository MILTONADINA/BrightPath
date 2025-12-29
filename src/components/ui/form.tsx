/**
 * Form Components
 * Migrated from Radix UI to Chakra UI v2
 * Blueprint Compliance: Chakra UI (Line 47)
 */

import {
  FormControl as ChakraFormControl,
  FormLabel as ChakraFormLabel,
  FormHelperText,
  FormErrorMessage,
  Box,
} from "@chakra-ui/react";
import * as React from "react";

import { Controller } from "react-hook-form";

export const Form = ({ children, ...props }: { children: React.ReactNode; onSubmit?: React.FormEventHandler<HTMLFormElement> }) => <form {...props}>{children}</form>;
export const FormField = Controller;
export const FormItem = ChakraFormControl;
export const FormLabel = ChakraFormLabel;
export const FormControl = ChakraFormControl;
export const FormDescription = FormHelperText;

// Custom FormMessage with role="alert" for accessibility
// Screen readers will announce error messages when they appear
export const FormMessage = React.forwardRef<
  HTMLDivElement,
  React.ComponentPropsWithoutRef<typeof FormErrorMessage>
>(({ children, ...props }, ref) => {
  if (!children) return null;

  return (
    <Box role="alert" aria-live="assertive">
      <FormErrorMessage ref={ref} {...props}>
        {children}
      </FormErrorMessage>
    </Box>
  );
});

FormMessage.displayName = "FormMessage";

