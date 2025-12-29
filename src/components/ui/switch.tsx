/**
 * Switch Component
 * Migrated from Radix UI to Chakra UI
 * Blueprint Compliance: Chakra UI (Line 47)
 */

import { Switch as ChakraSwitch, SwitchProps as ChakraSwitchProps } from "@chakra-ui/react";
import * as React from "react";
import { cn } from "@/lib/utils";

export interface SwitchProps extends Omit<ChakraSwitchProps, "checked"> {
  checked?: boolean;
  onCheckedChange?: (checked: boolean) => void;
}

const Switch = React.forwardRef<HTMLInputElement, SwitchProps>(
  ({ className, checked, onCheckedChange, ...props }, ref) => {
    return (
      <ChakraSwitch
        ref={ref}
        checked={checked}
        onCheckedChange={({ checked }) => onCheckedChange?.(checked)}
        className={cn(className)}
        {...props}
      />
    );
  }
);

Switch.displayName = "Switch";

export { Switch };
