/**
 * Toggle Component
 * Migrated from Chakra UI to MUI
 */

import ToggleButton from "@mui/material/ToggleButton";
import * as React from "react";

export interface ToggleProps {
  pressed?: boolean;
  onPressedChange?: (pressed: boolean) => void;
  children: React.ReactNode;
  className?: string;
  variant?: "default" | "outline";
  size?: "default" | "sm" | "lg";
  disabled?: boolean;
}

export const Toggle = React.forwardRef<HTMLButtonElement, ToggleProps>(
  ({ pressed, onPressedChange, children, className, size = "default", ...props }, ref) => {
    const muiSize = size === "lg" ? "large" : size === "sm" ? "small" : "medium";
    
    return (
      <ToggleButton
        ref={ref}
        value="toggle"
        selected={pressed}
        onChange={() => onPressedChange?.(!pressed)}
        size={muiSize}
        className={className}
        {...props}
      >
        {children}
      </ToggleButton>
    );
  }
);

Toggle.displayName = "Toggle";
