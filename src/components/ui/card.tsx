/**
 * Card Component
 * Migrated from Radix UI to Chakra UI v2
 * Blueprint Compliance: Chakra UI (Line 47)
 */

import { Box, BoxProps } from "@chakra-ui/react";
import * as React from "react";
import { cn } from "@/lib/utils";

const Card = React.forwardRef<HTMLDivElement, BoxProps>(
  ({ className, ...props }, ref) => (
    <Box
      ref={ref}
      borderRadius="lg"
      borderWidth="1px"
      bg="white"
      _dark={{ bg: "gray.800" }}
      className={cn("card shadow", className)}
      {...props}
    />
  )
);
Card.displayName = "Card";

const CardHeader = React.forwardRef<HTMLDivElement, BoxProps>(
  ({ className, ...props }, ref) => (
    <Box ref={ref} p={6} className={cn(className)} {...props} />
  )
);
CardHeader.displayName = "CardHeader";

const CardTitle = React.forwardRef<HTMLHeadingElement, BoxProps>(
  ({ className, ...props }, ref) => (
    <Box
      ref={ref}
      as="h3"
      fontSize="2xl"
      fontWeight="semibold"
      lineHeight="none"
      className={cn(className)}
      {...props}
    />
  )
);
CardTitle.displayName = "CardTitle";

const CardDescription = React.forwardRef<HTMLParagraphElement, BoxProps>(
  ({ className, ...props }, ref) => (
    <Box
      ref={ref}
      as="p"
      fontSize="sm"
      color="gray.500"
      _dark={{ color: "gray.400" }}
      className={cn(className)}
      {...props}
    />
  )
);
CardDescription.displayName = "CardDescription";

const CardContent = React.forwardRef<HTMLDivElement, BoxProps>(
  ({ className, ...props }, ref) => (
    <Box ref={ref} p={6} pt={0} className={cn(className)} {...props} />
  )
);
CardContent.displayName = "CardContent";

const CardFooter = React.forwardRef<HTMLDivElement, BoxProps>(
  ({ className, ...props }, ref) => (
    <Box
      ref={ref}
      p={6}
      pt={0}
      display="flex"
      alignItems="center"
      className={cn(className)}
      {...props}
    />
  )
);
CardFooter.displayName = "CardFooter";

export { Card, CardHeader, CardFooter, CardTitle, CardDescription, CardContent };
