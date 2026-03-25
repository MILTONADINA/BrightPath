/**
 * Card Component
 * MUI-based implementation exporting shadcn-compatible names.
 * Consumers may pass className for backward compatibility — it is forwarded
 * directly to the underlying MUI element (MUI applies it to the root DOM node).
 */

import * as React from "react";
import MuiCard from "@mui/material/Card";
import MuiCardContent from "@mui/material/CardContent";
import MuiCardActions from "@mui/material/CardActions";
import Typography from "@mui/material/Typography";
import Box from "@mui/material/Box";

// ---------------------------------------------------------------------------
// Shared prop interface — mirrors the original shadcn API surface
// ---------------------------------------------------------------------------
export interface CardProps extends React.HTMLAttributes<HTMLDivElement> {
  className?: string;
  children?: React.ReactNode;
  sx?: Record<string, unknown>;
}

// ---------------------------------------------------------------------------
// Card — root container (MUI Paper/Card with subtle elevation)
// ---------------------------------------------------------------------------
const Card = React.forwardRef<HTMLDivElement, CardProps>(
  ({ className, children, ...props }, ref) => (
    <MuiCard
      ref={ref}
      className={className}
      sx={{ borderRadius: 2 }}
      {...props}
    >
      {children}
    </MuiCard>
  )
);
Card.displayName = "Card";

// ---------------------------------------------------------------------------
// CardHeader — top section with padding, equivalent to shadcn CardHeader
// ---------------------------------------------------------------------------
const CardHeader = React.forwardRef<HTMLDivElement, CardProps>(
  ({ className, children, ...props }, ref) => (
    <Box
      ref={ref}
      className={className}
      sx={{ p: 3 }}
      {...props}
    >
      {children}
    </Box>
  )
);
CardHeader.displayName = "CardHeader";

// ---------------------------------------------------------------------------
// CardTitle — prominent heading inside a card header
// MUI Typography with component="h3" has complex polymorphic ref types.
// We use a plain forwardRef to Box<"h3"> to sidestep the overload conflict
// while keeping the same visual appearance.
// ---------------------------------------------------------------------------
const CardTitle = React.forwardRef<HTMLHeadingElement, CardProps>(
  ({ className, children, ...props }, ref) => (
    <Box
      ref={ref}
      component="h3"
      className={className}
      sx={{
        fontSize: "1.125rem",
        fontWeight: 600,
        lineHeight: 1.4,
        m: 0,
      }}
      {...props}
    >
      {children}
    </Box>
  )
);
CardTitle.displayName = "CardTitle";

// ---------------------------------------------------------------------------
// CardDescription — muted supporting text beneath the title
// ---------------------------------------------------------------------------
const CardDescription = React.forwardRef<HTMLParagraphElement, CardProps>(
  ({ className, children, ...props }, ref) => (
    <Box
      ref={ref}
      component="p"
      className={className}
      sx={{
        fontSize: "0.875rem",
        color: "text.secondary",
        m: 0,
      }}
      {...props}
    >
      {children}
    </Box>
  )
);
CardDescription.displayName = "CardDescription";

// ---------------------------------------------------------------------------
// CardContent — main body section (uses MUI CardContent for standard padding)
// ---------------------------------------------------------------------------
const CardContent = React.forwardRef<HTMLDivElement, CardProps>(
  ({ className, children, ...props }, ref) => (
    <MuiCardContent ref={ref} className={className} {...props}>
      {children}
    </MuiCardContent>
  )
);
CardContent.displayName = "CardContent";

// ---------------------------------------------------------------------------
// CardFooter — action/footer row (uses MUI CardActions for flex layout)
// ---------------------------------------------------------------------------
const CardFooter = React.forwardRef<HTMLDivElement, CardProps>(
  ({ className, children, ...props }, ref) => (
    <MuiCardActions ref={ref} className={className} {...props}>
      {children}
    </MuiCardActions>
  )
);
CardFooter.displayName = "CardFooter";

// ---------------------------------------------------------------------------
// Named exports — identical to the original shadcn export surface
// ---------------------------------------------------------------------------
export { Card, CardHeader, CardFooter, CardTitle, CardDescription, CardContent };
