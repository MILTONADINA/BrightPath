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
    // WCAG 4.1.2 / axe aria-progressbar-name: role="progressbar" requires an
    // accessible name. Default one when the caller didn't provide a label.
    const hasAccessibleName = props["aria-label"] || props["aria-labelledby"];

    return (
      <LinearProgress
        ref={ref}
        variant="determinate"
        value={normalizedValue}
        className={className}
        aria-label={hasAccessibleName ? undefined : "Progress"}
        {...props}
      />
    );
  }
);

Progress.displayName = "Progress";

export { Progress };
