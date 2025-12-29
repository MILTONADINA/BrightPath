/**
 * Progress Component
 * Migrated to Chakra UI v2
 * Blueprint Compliance: Chakra UI (Line 47)
 */

import { Progress as ChakraProgress } from "@chakra-ui/react";
import * as React from "react";

export interface ProgressProps {
  value?: number;
  max?: number;
  className?: string;
}

export const Progress = React.forwardRef<HTMLDivElement, ProgressProps>(
  ({ value, max = 100, ...props }, ref) => {
    return (
      <ChakraProgress
        ref={ref}
        value={value}
        max={max}
        {...props}
      />
    );
  }
);

Progress.displayName = "Progress";
