/**
 * Checkbox Component
 * Migrated from Radix UI to Chakra UI
 * Blueprint Compliance: Chakra UI (Line 47)
 */

import { Checkbox as ChakraCheckbox, CheckboxProps as ChakraCheckboxProps } from "@chakra-ui/react";
import * as React from "react";
import { cn } from "@/lib/utils";

export interface CheckboxProps extends Omit<ChakraCheckboxProps, "checked"> {
  checked?: boolean;
  onCheckedChange?: (checked: boolean) => void;
}

const Checkbox = React.forwardRef<HTMLInputElement, CheckboxProps>(
  ({ className, checked, onCheckedChange, ...props }, ref) => {
    return (
      <ChakraCheckbox
        ref={ref}
        isChecked={checked}
        onChange={(e) => onCheckedChange?.(e.target.checked)}
        className={cn(className)}
        {...props}
      />
    );
  }
);

Checkbox.displayName = "Checkbox";

export { Checkbox };
