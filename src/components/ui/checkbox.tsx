import MuiCheckbox, { CheckboxProps as MuiCheckboxProps } from "@mui/material/Checkbox";
import FormControlLabel from "@mui/material/FormControlLabel";
import * as React from "react";

export interface CheckboxProps extends Omit<MuiCheckboxProps, "onChange" | "checked"> {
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
        className={className}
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
