import MuiSwitch, { SwitchProps as MuiSwitchProps } from "@mui/material/Switch";
import FormControlLabel from "@mui/material/FormControlLabel";
import * as React from "react";

export interface SwitchProps extends Omit<MuiSwitchProps, "onChange" | "checked"> {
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
        className={className}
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
