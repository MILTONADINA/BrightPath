/**
 * Progress Component
 * Migrated from Chakra UI to MUI
 */

import LinearProgress from "@mui/material/LinearProgress";
import * as React from "react";

export interface ProgressProps {
  value?: number;
  max?: number;
  className?: string;
}

export const Progress = React.forwardRef<HTMLDivElement, ProgressProps>(
  ({ value = 0, max = 100, className, ...props }, ref) => {
    const normalizedValue = (value / max) * 100;
    
    return (
      <LinearProgress
        ref={ref}
        variant="determinate"
        value={normalizedValue}
        className={className}
        {...props}
      />
    );
  }
);

Progress.displayName = "Progress";
