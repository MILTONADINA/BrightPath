/**
 * Slider Component
 * Migrated to Chakra UI v2
 * Blueprint Compliance: Chakra UI (Line 47)
 */

import {
  Slider as ChakraSlider,
  SliderTrack,
  SliderFilledTrack,
  SliderThumb,
  SliderMark,
} from "@chakra-ui/react";
import * as React from "react";

export interface SliderProps {
  value?: number[];
  defaultValue?: number[];
  min?: number;
  max?: number;
  step?: number;
  onChange?: (value: number[]) => void;
  className?: string;
}

export const Slider = React.forwardRef<HTMLDivElement, SliderProps>(
  ({ value, defaultValue, onChange, ...props }, ref) => {
    // Chakra v2 Slider takes a single number for value, or array for RangeSlider
    // Assuming single slider for now based on SliderRoot, but if array is passed we might need RangeSlider
    // Mapping array value to single value for standard Slider if needed, or using just value[0]

    // Simplification: Standard Slider in Chakra v2
    const handleChange = (val: number) => {
      if (onChange) onChange([val]);
    };

    const val = value ? value[0] : (defaultValue ? defaultValue[0] : undefined);

    return (
      <ChakraSlider
        value={val}
        onChange={handleChange}
        {...props}
        ref={ref}
      >
        <SliderTrack>
          <SliderFilledTrack />
        </SliderTrack>
        <SliderThumb />
      </ChakraSlider>
    );
  }
);

Slider.displayName = "Slider";
