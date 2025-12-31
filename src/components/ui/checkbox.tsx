/**
 * Checkbox Component
 * Migrated from Chakra UI to MUI
 */

import MuiCheckbox from "@mui/material/Checkbox";
import FormControlLabel from "@mui/material/FormControlLabel";
import * as React from "react";
import { cn } from "@/lib/utils";

export interface CheckboxProps {
  checked?: boolean;
  onCheckedChange?: (checked: boolean) => void;
  className?: string;
  disabled?: boolean;
  id?: string;
  name?: string;
  value?: string;
  label?: React.ReactNode;
}

const Checkbox = React.forwardRef<HTMLButtonElement, CheckboxProps>(
  ({ className, checked, onCheckedChange, label, ...props }, ref) => {
    const checkbox = (
      <MuiCheckbox
        ref={ref}
        checked={checked}
        onChange={(e) => onCheckedChange?.(e.target.checked)}
        className={cn(className)}
        size="small"
        {...props}
      />
    );

    if (label) {
      return <FormControlLabel control={checkbox} label={label} />;
    }

    return checkbox;
  }
);

Checkbox.displayName = "Checkbox";

export { Checkbox };
