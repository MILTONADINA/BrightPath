/**
 * Slider Component
 * Migrated from Chakra UI to MUI
 */

import MuiSlider from "@mui/material/Slider";
import type { SxProps, Theme } from "@mui/material/styles";
import * as React from "react";

export interface SliderProps {
  value?: number[];
  defaultValue?: number[];
  min?: number;
  max?: number;
  step?: number;
  onChange?: (value: number[]) => void;
  onValueChange?: (value: number[]) => void;
  className?: string;
  disabled?: boolean;
  sx?: SxProps<Theme>;
}

export const Slider = React.forwardRef<HTMLSpanElement, SliderProps>(
  ({ value, defaultValue, onChange, onValueChange, min = 0, max = 100, step = 1, className, sx, ...props }, ref) => {
    const handleChange = (_event: Event, newValue: number | number[]) => {
      const valueArray = Array.isArray(newValue) ? newValue : [newValue];
      onChange?.(valueArray);
      onValueChange?.(valueArray);
    };

    const val = value ? (value.length === 1 ? value[0] : value) : undefined;
    const defVal = defaultValue ? (defaultValue.length === 1 ? defaultValue[0] : defaultValue) : undefined;

    return (
      <MuiSlider
        ref={ref}
        value={val}
        defaultValue={defVal}
        onChange={handleChange}
        min={min}
        max={max}
        step={step}
        className={className}
        sx={sx}
        {...props}
      />
    );
  }
);

Slider.displayName = "Slider";
