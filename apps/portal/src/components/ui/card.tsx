/**
 * Card Component
 * MUI-based implementation exporting shadcn-compatible names.
 * Consumers may pass className for backward compatibility — it is forwarded
 * directly to the underlying MUI element (MUI applies it to the root DOM node).
 */

import * as React from "react";
import Paper, { type PaperProps } from "@mui/material/Paper";
import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import type { SxProps, Theme } from "@mui/material/styles";

// ---------------------------------------------------------------------------
// Shared prop interface — mirrors the original shadcn API surface
// ---------------------------------------------------------------------------
export interface CardProps extends React.HTMLAttributes<HTMLDivElement> {
  className?: string;
  children?: React.ReactNode;
  sx?: SxProps<Theme>;
}

// ---------------------------------------------------------------------------
// Card — root container (MUI Paper with outlined variant)
// ---------------------------------------------------------------------------
const Card = React.forwardRef<HTMLDivElement, CardProps>(
  ({ className, children, sx, ...props }, ref) => (
    <Paper
      ref={ref}
      variant="outlined"
      className={className}
      sx={[
        {
          borderRadius: 2,
          overflow: "hidden",
        },
        ...(Array.isArray(sx) ? sx : sx ? [sx] : []),
      ]}
      {...props}
    >
      {children}
    </Paper>
  ),
);
Card.displayName = "Card";

// ---------------------------------------------------------------------------
// CardHeader — top section with padding
// ---------------------------------------------------------------------------
const CardHeader = React.forwardRef<HTMLDivElement, CardProps>(
  ({ className, children, sx, ...props }, ref) => (
    <Box
      ref={ref}
      className={className}
      sx={[
        {
          display: "flex",
          flexDirection: "column",
          gap: 0.5,
          p: 3,
          pb: 0,
        },
        ...(Array.isArray(sx) ? sx : sx ? [sx] : []),
      ]}
      {...props}
    >
      {children}
    </Box>
  ),
);
CardHeader.displayName = "CardHeader";

// ---------------------------------------------------------------------------
// CardTitle — prominent heading inside a card header
// ---------------------------------------------------------------------------
const CardTitle = React.forwardRef<HTMLHeadingElement, CardProps>(
  ({ className, children, sx, ...props }, ref) => (
    <Typography
      ref={ref}
      variant="h6"
      component="h3"
      className={className}
      sx={[
        {
          fontWeight: 600,
          lineHeight: 1.4,
          m: 0,
        },
        ...(Array.isArray(sx) ? sx : sx ? [sx] : []),
      ]}
      {...(props as React.ComponentPropsWithoutRef<typeof Typography>)}
    >
      {children}
    </Typography>
  ),
);
CardTitle.displayName = "CardTitle";

// ---------------------------------------------------------------------------
// CardDescription — muted supporting text beneath the title
// ---------------------------------------------------------------------------
const CardDescription = React.forwardRef<HTMLParagraphElement, CardProps>(
  ({ className, children, sx, ...props }, ref) => (
    <Typography
      ref={ref}
      variant="body2"
      color="text.secondary"
      component="p"
      className={className}
      sx={[
        {
          m: 0,
        },
        ...(Array.isArray(sx) ? sx : sx ? [sx] : []),
      ]}
      {...(props as React.ComponentPropsWithoutRef<typeof Typography>)}
    >
      {children}
    </Typography>
  ),
);
CardDescription.displayName = "CardDescription";

// ---------------------------------------------------------------------------
// CardContent — main body section with standard padding
// ---------------------------------------------------------------------------
const CardContent = React.forwardRef<HTMLDivElement, CardProps>(
  ({ className, children, sx, ...props }, ref) => (
    <Box
      ref={ref}
      className={className}
      sx={[
        {
          p: 3,
        },
        ...(Array.isArray(sx) ? sx : sx ? [sx] : []),
      ]}
      {...props}
    >
      {children}
    </Box>
  ),
);
CardContent.displayName = "CardContent";

// ---------------------------------------------------------------------------
// CardFooter — action/footer row with flex layout
// ---------------------------------------------------------------------------
const CardFooter = React.forwardRef<HTMLDivElement, CardProps>(
  ({ className, children, sx, ...props }, ref) => (
    <Box
      ref={ref}
      className={className}
      sx={[
        {
          display: "flex",
          alignItems: "center",
          gap: 1,
          p: 3,
          pt: 0,
        },
        ...(Array.isArray(sx) ? sx : sx ? [sx] : []),
      ]}
      {...props}
    >
      {children}
    </Box>
  ),
);
CardFooter.displayName = "CardFooter";

// ---------------------------------------------------------------------------
// Named exports — identical to the original shadcn export surface
// ---------------------------------------------------------------------------
export { Card, CardHeader, CardFooter, CardTitle, CardDescription, CardContent };
