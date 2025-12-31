/**
 * Toggle Group Component
 * Migrated from Chakra UI to MUI
 */

import MuiToggleButtonGroup from "@mui/material/ToggleButtonGroup";
import MuiToggleButton from "@mui/material/ToggleButton";
import * as React from "react";

export interface ToggleGroupProps {
  type?: "single" | "multiple";
  value?: string | string[];
  onValueChange?: (value: string | string[]) => void;
  children: React.ReactNode;
  className?: string;
}

interface ToggleGroupItemProps {
  children?: React.ReactNode;
  value: string;
  className?: string;
  disabled?: boolean;
}

export const ToggleGroup = ({ 
  type = "single", 
  value, 
  onValueChange, 
  children, 
  className,
  ...props 
}: ToggleGroupProps) => {
  const handleChange = (
    _event: React.MouseEvent<HTMLElement>,
    newValue: string | string[] | null
  ) => {
    if (type === "single") {
      onValueChange?.(newValue as string);
    } else {
      onValueChange?.(newValue as string[]);
    }
  };

  return (
    <MuiToggleButtonGroup
      value={value}
      exclusive={type === "single"}
      onChange={handleChange}
      className={className}
      {...props}
    >
      {children}
    </MuiToggleButtonGroup>
  );
};

export const ToggleGroupItem = ({ children, value, className, ...props }: ToggleGroupItemProps) => {
  return (
    <MuiToggleButton value={value} className={className} {...props}>
      {children}
    </MuiToggleButton>
  );
};
