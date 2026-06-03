import LinearProgress, { LinearProgressProps } from "@mui/material/LinearProgress";
import * as React from "react";

export interface ProgressProps extends Omit<LinearProgressProps, "value" | "variant"> {
  value?: number;
  max?: number;
  className?: string;
}

const Progress = React.forwardRef<HTMLSpanElement, ProgressProps>(
  ({ value = 0, max = 100, className, ...props }, ref) => {
    const normalizedValue = max > 0 ? Math.min(100, Math.max(0, (value / max) * 100)) : 0;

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

export { Progress };
