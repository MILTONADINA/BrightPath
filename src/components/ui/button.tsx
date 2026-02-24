/**
 * Button Component
 * Migrated from Chakra UI to MUI
 */

import Button from "@mui/material/Button";
import IconButton from "@mui/material/IconButton";
import * as React from "react";

export interface ButtonProps extends Omit<React.ComponentProps<typeof Button>, "variant" | "color" | "size"> {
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
          sx={{
            transition: 'all 150ms ease-out',
            '&:hover': {
              backgroundColor: 'rgba(0, 0, 0, 0.08)',
              transform: 'scale(1.05)',
            },
            '&:active': {
              transform: 'scale(0.95)',
            },
          }}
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

export { CustomButton as Button };
