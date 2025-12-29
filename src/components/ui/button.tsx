/**
 * Button Component
 * Migrated from Radix UI to Chakra UI with asChild support
 * Blueprint Compliance: Chakra UI (Line 47)
 */

import { Button as ChakraButton, ButtonProps as ChakraButtonProps } from "@chakra-ui/react";
import * as React from "react";

// Map old Radix button variants to Chakra variants
export interface ButtonProps extends Omit<ChakraButtonProps, "variant" | "colorScheme"> {
  variant?: "default" | "destructive" | "outline" | "secondary" | "ghost" | "link" | "success" | "accent";
  size?: "default" | "sm" | "lg" | "icon";
  /**
   * When true, renders the first child directly with button styles applied via React.cloneElement.
   * Useful for rendering links styled as buttons (e.g., with react-router Link).
   */
  asChild?: boolean;
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ variant = "default", size = "default", asChild = false, children, className, ...props }, ref) => {
    // Map custom variants to Chakra props
    const getVariantProps = () => {
      switch (variant) {
        case "default":
          return { colorScheme: "blue", variant: "solid" };
        case "destructive":
          return { colorScheme: "red", variant: "solid" };
        case "outline":
          return { variant: "outline", colorScheme: "gray" };
        case "secondary":
          return { colorScheme: "gray", variant: "solid" };
        case "ghost":
          return { variant: "ghost" };
        case "link":
          return { variant: "link" };
        case "success":
          return { colorScheme: "green", variant: "solid" };
        case "accent":
          return { colorScheme: "purple", variant: "solid" };
        default:
          return { colorScheme: "blue", variant: "solid" };
      }
    };

    // Map sizes
    const chakraSize = size === "default" ? "md" : size === "icon" ? "md" : size;

    const variantProps = getVariantProps();

    // asChild implementation: Clone the first child element and apply button styles
    if (asChild && React.isValidElement(children)) {
      // Extract the child's existing props
      const childProps = children.props as Record<string, unknown>;
      
      // Merge className if the child has one
      const mergedClassName = [childProps.className, className]
        .filter(Boolean)
        .join(" ");

      // Clone the child with merged props
      return React.cloneElement(children, {
        ...childProps,
        className: mergedClassName || undefined,
        // Pass through button-like props for styling
        "data-variant": variant,
        "data-size": size,
      } as React.HTMLAttributes<HTMLElement>);
    }

    return (
      <ChakraButton
        ref={ref}
        size={chakraSize}
        className={className}
        {...variantProps}
        {...props}
      >
        {children}
      </ChakraButton>
    );
  }
);

Button.displayName = "Button";

// buttonVariants function for className generation (used by calendar, pagination, etc.)
const buttonVariants = ({ variant = "default", size = "default" }: { variant?: ButtonProps["variant"]; size?: ButtonProps["size"] } = {}) => {
  const variantClasses: Record<string, string> = {
    default: "bg-primary text-primary-foreground hover:bg-primary/90",
    destructive: "bg-destructive text-destructive-foreground hover:bg-destructive/90",
    outline: "border border-input bg-background hover:bg-accent hover:text-accent-foreground",
    secondary: "bg-secondary text-secondary-foreground hover:bg-secondary/80",
    ghost: "hover:bg-accent hover:text-accent-foreground",
    link: "text-primary underline-offset-4 hover:underline",
    success: "bg-green-600 text-white hover:bg-green-700",
    accent: "bg-purple-600 text-white hover:bg-purple-700",
  };

  const sizeClasses: Record<string, string> = {
    default: "h-10 px-4 py-2",
    sm: "h-9 rounded-md px-3",
    lg: "h-11 rounded-md px-8",
    icon: "h-10 w-10",
  };

  return `inline-flex items-center justify-center rounded-md text-sm font-medium ring-offset-background transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 ${variantClasses[variant || "default"]} ${sizeClasses[size || "default"]}`;
};

// eslint-disable-next-line react-refresh/only-export-components
export { Button, buttonVariants };
