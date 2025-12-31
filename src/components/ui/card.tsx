/**
 * Card Component
 * Migrated from Chakra UI to MUI
 */

import MuiCard from "@mui/material/Card";
import MuiCardHeader from "@mui/material/CardHeader";
import MuiCardContent from "@mui/material/CardContent";
import MuiCardActions from "@mui/material/CardActions";
import Typography from "@mui/material/Typography";
import Box from "@mui/material/Box";
import * as React from "react";
import { cn } from "@/lib/utils";

export interface CardProps extends React.HTMLAttributes<HTMLDivElement> {
  className?: string;
  children?: React.ReactNode;
}

const Card = React.forwardRef<HTMLDivElement, CardProps>(
  ({ className, children, ...props }, ref) => (
    <MuiCard
      ref={ref}
      className={cn("shadow", className)}
      sx={{ borderRadius: 2 }}
      {...props}
    >
      {children}
    </MuiCard>
  )
);
Card.displayName = "Card";

const CardHeader = React.forwardRef<HTMLDivElement, CardProps>(
  ({ className, children, ...props }, ref) => (
    <Box ref={ref} p={3} className={cn(className)} {...props}>
      {children}
    </Box>
  )
);
CardHeader.displayName = "CardHeader";

const CardTitle = React.forwardRef<HTMLHeadingElement, CardProps>(
  ({ className, children, ...props }, ref) => (
    <Typography
      ref={ref}
      variant="h5"
      component="h3"
      fontWeight="semibold"
      className={cn(className)}
      {...props}
    >
      {children}
    </Typography>
  )
);
CardTitle.displayName = "CardTitle";

const CardDescription = React.forwardRef<HTMLParagraphElement, CardProps>(
  ({ className, children, ...props }, ref) => (
    <Typography
      ref={ref}
      variant="body2"
      color="text.secondary"
      className={cn(className)}
      {...props}
    >
      {children}
    </Typography>
  )
);
CardDescription.displayName = "CardDescription";

const CardContent = React.forwardRef<HTMLDivElement, CardProps>(
  ({ className, children, ...props }, ref) => (
    <MuiCardContent ref={ref} className={cn(className)} {...props}>
      {children}
    </MuiCardContent>
  )
);
CardContent.displayName = "CardContent";

const CardFooter = React.forwardRef<HTMLDivElement, CardProps>(
  ({ className, children, ...props }, ref) => (
    <MuiCardActions ref={ref} className={cn(className)} {...props}>
      {children}
    </MuiCardActions>
  )
);
CardFooter.displayName = "CardFooter";

export { Card, CardHeader, CardFooter, CardTitle, CardDescription, CardContent };
