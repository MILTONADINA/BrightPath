/**
 * Label Component
 * MUI-based implementation — replaces Radix UI label
 * Blueprint Compliance: MUI (Material UI)
 */

import * as React from "react";
import FormLabel from "@mui/material/FormLabel";

export type LabelProps = React.ComponentPropsWithoutRef<typeof FormLabel> & {
  /** Native htmlFor — wired through MUI FormLabel's htmlFor */
  htmlFor?: string;
  className?: string;
  children?: React.ReactNode;
};

export const Label = React.forwardRef<HTMLLabelElement, LabelProps>(
  ({ className, sx, htmlFor, children, ...props }, ref) => (
    <FormLabel
      ref={ref}
      htmlFor={htmlFor}
      className={className}
      sx={{
        fontSize: "0.875rem",
        fontWeight: 500,
        lineHeight: 1,
        color: "text.primary",
        "&.Mui-disabled": {
          cursor: "not-allowed",
          opacity: 0.7,
        },
        ...sx,
      }}
      {...props}
    >
      {children}
    </FormLabel>
  ),
);

Label.displayName = "Label";
