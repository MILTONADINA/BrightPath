/**
 * Aspect Ratio Component
 * Migrated from Chakra UI to a pure CSS/MUI Box implementation
 */

import Box from "@mui/material/Box";
import * as React from "react";

export interface AspectRatioProps {
  ratio?: number;
  children: React.ReactNode;
  className?: string;
}

export const AspectRatio = ({ ratio = 16 / 9, children, className, ...props }: AspectRatioProps) => {
  return (
    <Box
      className={className}
      sx={{
        position: "relative",
        width: "100%",
        paddingBottom: `${(1 / ratio) * 100}%`,
        "& > *": {
          position: "absolute",
          top: 0,
          left: 0,
          width: "100%",
          height: "100%",
          objectFit: "cover",
        },
      }}
      {...props}
    >
      {children}
    </Box>
  );
};
