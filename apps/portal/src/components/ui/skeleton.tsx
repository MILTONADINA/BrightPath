import MuiSkeleton, { SkeletonProps as MuiSkeletonProps } from "@mui/material/Skeleton";
import * as React from "react";

export interface SkeletonProps extends MuiSkeletonProps {
  className?: string;
}

const Skeleton = React.forwardRef<HTMLSpanElement, SkeletonProps>(
  ({ className, variant = "rectangular", ...props }, ref) => {
    return (
      <MuiSkeleton
        ref={ref}
        variant={variant}
        className={className}
        aria-busy="true"
        aria-label="Loading content"
        role="status"
        {...props}
      />
    );
  }
);

Skeleton.displayName = "Skeleton";

export { Skeleton };
