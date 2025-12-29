/**
 * Input Component
 * Migrated from Radix UI to Chakra UI
 * Blueprint Compliance: Chakra UI (Line 47)
 */

import { Input as ChakraInput, InputProps as ChakraInputProps } from "@chakra-ui/react";
import * as React from "react";
import { cn } from "@/lib/utils";

// Using ChakraInputProps directly for type compatibility
export type InputProps = ChakraInputProps;

const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ className, type = "text", ...props }, ref) => {
    return (
      <input
        type={type}
        ref={ref}
        className={cn(
          "flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background file:border-0 file:bg-transparent file:text-sm file:font-medium placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50",
          className
        )}
        {...props}
      />
    );
  }
);

Input.displayName = "Input";

export { Input };
