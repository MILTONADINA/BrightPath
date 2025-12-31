/**
 * RadioGroup Component
 * Migrated from Chakra UI to MUI
 */

import MuiRadioGroup from "@mui/material/RadioGroup";
import MuiRadio from "@mui/material/Radio";
import FormControlLabel from "@mui/material/FormControlLabel";
import * as React from "react";

export interface RadioGroupProps {
  value?: string;
  onValueChange?: (value: string) => void;
  className?: string;
  children?: React.ReactNode;
  name?: string;
  defaultValue?: string;
}

export interface RadioGroupItemProps {
  value: string;
  label?: React.ReactNode;
  className?: string;
  disabled?: boolean;
  id?: string;
}

const RadioGroup = React.forwardRef<HTMLDivElement, RadioGroupProps>(
  ({ value, onValueChange, className, children, ...props }, ref) => {
    return (
      <MuiRadioGroup
        ref={ref}
        value={value}
        onChange={(e) => onValueChange?.(e.target.value)}
        className={className}
        {...props}
      >
        {children}
      </MuiRadioGroup>
    );
  }
);

RadioGroup.displayName = "RadioGroup";

const RadioGroupItem = React.forwardRef<HTMLButtonElement, RadioGroupItemProps>(
  ({ value, label, className, ...props }, ref) => {
    if (label) {
      return (
        <FormControlLabel
          value={value}
          control={<MuiRadio ref={ref} size="small" className={className} {...props} />}
          label={label}
        />
      );
    }

    return <MuiRadio ref={ref} value={value} size="small" className={className} {...props} />;
  }
);

RadioGroupItem.displayName = "RadioGroupItem";

export { RadioGroup, RadioGroupItem };
