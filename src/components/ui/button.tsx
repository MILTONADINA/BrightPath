/**
 * Button Component
 * Migrated from Chakra UI to MUI
 */

import Button from "@mui/material/Button";
import IconButton from "@mui/material/IconButton";
import * as React from "react";

export interface ButtonProps extends Omit<React.ComponentProps<typeof Button>, "variant" | "color"> {
  variant?: "default" | "destructive" | "outline" | "secondary" | "ghost" | "link" | "success" | "accent";
  size?: "default" | "sm" | "lg" | "icon";
  /**
   * When true, renders the first child directly with button styles applied via React.cloneElement.
   * Useful for rendering links styled as buttons (e.g., with react-router Link).
   */
  asChild?: boolean;
}

const CustomButton = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ variant = "default", size = "default", asChild = false, children, className, ...props }, ref) => {
    // Map custom variants to MUI props
    const getVariantProps = (): { variant?: "contained" | "outlined" | "text"; color?: "primary" | "secondary" | "error" | "success" | "info" | "warning" | "inherit" } => {
      switch (variant) {
        case "default":
          return { variant: "contained", color: "primary" };
        case "destructive":
          return { variant: "contained", color: "error" };
        case "outline":
          return { variant: "outlined", color: "inherit" };
        case "secondary":
          return { variant: "contained", color: "secondary" };
        case "ghost":
          return { variant: "text", color: "inherit" };
        case "link":
          return { variant: "text", color: "primary" };
        case "success":
          return { variant: "contained", color: "success" };
        case "accent":
          return { variant: "contained", color: "secondary" };
        default:
          return { variant: "contained", color: "primary" };
      }
    };

    // Map sizes to MUI sizes
    const muiSize = size === "default" ? "medium" : size === "lg" ? "large" : "small";

    const variantProps = getVariantProps();

    // asChild implementation: Clone the first child element and apply button styles
    if (asChild && React.isValidElement(children)) {
      const childProps = children.props as Record<string, unknown>;
      
      const mergedClassName = [childProps.className, className]
        .filter(Boolean)
        .join(" ");

      return React.cloneElement(children, {
        ...childProps,
        className: mergedClassName || undefined,
        "data-variant": variant,
        "data-size": size,
      } as React.HTMLAttributes<HTMLElement>);
    }

    // Icon buttons use MUI's IconButton
    if (size === "icon") {
      return (
        <IconButton
          ref={ref}
          color={variantProps.color}
          className={className}
          {...props}
        >
          {children}
        </IconButton>
      );
    }

    return (
      <Button
        ref={ref}
        size={muiSize}
        className={className}
        {...variantProps}
        {...props}
      >
        {children}
      </Button>
    );
  }
);

CustomButton.displayName = "Button";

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
export { CustomButton as Button, buttonVariants };
