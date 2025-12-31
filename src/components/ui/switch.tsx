/**
 * Switch Component
 * Migrated from Chakra UI to MUI
 */

import MuiSwitch from "@mui/material/Switch";
import FormControlLabel from "@mui/material/FormControlLabel";
import * as React from "react";
import { cn } from "@/lib/utils";

export interface SwitchProps {
  checked?: boolean;
  onCheckedChange?: (checked: boolean) => void;
  className?: string;
  disabled?: boolean;
  id?: string;
  name?: string;
  label?: React.ReactNode;
}

const Switch = React.forwardRef<HTMLButtonElement, SwitchProps>(
  ({ className, checked, onCheckedChange, label, ...props }, ref) => {
    const switchComponent = (
      <MuiSwitch
        ref={ref}
        checked={checked}
        onChange={(e) => onCheckedChange?.(e.target.checked)}
        className={cn(className)}
        size="small"
        {...props}
      />
    );

    if (label) {
      return <FormControlLabel control={switchComponent} label={label} />;
    }

    return switchComponent;
  }
);

Switch.displayName = "Switch";

export { Switch };
