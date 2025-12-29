/**
 * Toggle Component
 * Migrated from Radix UI to Chakra UI
 * Blueprint Compliance: Chakra UI (Line 47)
 */

import { Button } from "@chakra-ui/react";
import * as React from "react";

export interface ToggleProps {
  pressed?: boolean;
  onPressedChange?: (pressed: boolean) => void;
  children: React.ReactNode;
  className?: string;
}

export const Toggle = React.forwardRef<HTMLButtonElement, ToggleProps>(
  ({ pressed, onPressedChange, children, ...props }, ref) => {
    return (
      <Button
        ref={ref}
        variant={pressed ? "solid" : "outline"}
        onClick={() => onPressedChange?.(!pressed)}
        {...props}
      >
        {children}
      </Button>
    );
  }
);

Toggle.displayName = "Toggle";
