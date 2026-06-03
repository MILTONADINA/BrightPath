/**
 * Button Component — MUI-based implementation
 * Exports shadcn-compatible API (Button, ButtonProps, buttonVariants)
 * so all consuming files continue to work without changes.
 */
/* eslint-disable react-refresh/only-export-components */

import * as React from "react";
import MuiButton from "@mui/material/Button";
import IconButton from "@mui/material/IconButton";


export interface ButtonProps
  extends Omit<React.ComponentProps<typeof MuiButton>, "variant" | "color" | "size"> {
  variant?: "default" | "destructive" | "outline" | "secondary" | "ghost" | "link" | "success" | "accent";
  size?: "default" | "sm" | "lg" | "icon";
  /**
   * When true, renders the first child element directly with props spread via React.cloneElement.
   * Useful for rendering links styled as buttons (e.g., react-router <Link>).
   */
  asChild?: boolean;
}

type MuiVariant = "contained" | "outlined" | "text";
type MuiColor = "primary" | "secondary" | "error" | "success" | "info" | "warning" | "inherit";

interface VariantProps {
  variant?: MuiVariant;
  color?: MuiColor;
  sx?: object;
}

function getVariantProps(variant: ButtonProps["variant"]): VariantProps {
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
      return {
        variant: "text",
        color: "primary",
        sx: {
          textDecoration: "underline",
          textUnderlineOffset: "4px",
          "&:hover": { textDecoration: "underline" },
        },
      };
    case "success":
      return { variant: "contained", color: "success" };
    case "accent":
      return { variant: "contained", color: "secondary" };
    default:
      return { variant: "contained", color: "primary" };
  }
}

function getMuiSize(size: ButtonProps["size"]): "small" | "medium" | "large" {
  if (size === "lg") return "large";
  if (size === "sm") return "small";
  return "medium"; // "default" and "icon" both use medium base
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  (
    {
      variant = "default",
      size = "default",
      asChild = false,
      children,
      className,
      sx,
      ...props
    },
    ref,
  ) => {
    // asChild: clone the first child and forward props to it
    if (asChild && React.isValidElement(children)) {
      const child = children as React.ReactElement<Record<string, unknown>>;
      const childProps = child.props;
      const mergedClassName = [childProps.className as string | undefined, className]
        .filter(Boolean)
        .join(" ");

      return React.cloneElement(child, {
        ...childProps,
        className: mergedClassName || undefined,
        "data-variant": variant,
        "data-size": size,
      });
    }

    // Icon size: use MUI IconButton (square, icon-optimised)
    if (size === "icon") {
      const { color } = getVariantProps(variant);
      return (
        <IconButton
          ref={ref}
          color={color === "inherit" ? undefined : color}
          className={className}
          sx={{
            transition: "all 150ms ease-out",
            "&:hover": {
              backgroundColor: "rgba(0, 0, 0, 0.08)",
              transform: "scale(1.05)",
            },
            "&:active": {
              transform: "scale(0.95)",
            },
            ...sx,
          }}
          {...(props as React.ComponentProps<typeof IconButton>)}
        >
          {children}
        </IconButton>
      );
    }

    const { sx: variantSx, ...variantProps } = getVariantProps(variant);

    return (
      <MuiButton
        ref={ref}
        size={getMuiSize(size)}
        className={className}
        sx={{ ...variantSx, ...sx }}
        {...variantProps}
        {...props}
      >
        {children}
      </MuiButton>
    );
  },
);

Button.displayName = "Button";

/**
 * buttonVariants — compatibility shim (no-op).
 *
 * Previously used class-variance-authority (CVA) to generate Tailwind class strings.
 * Now that Button is MUI-based, Tailwind class generation is no longer needed.
 * Returns an empty string; actual styling is handled by MUI theme tokens.
 */
export interface ButtonVariantOptions {
  variant?: ButtonProps["variant"];
  size?: ButtonProps["size"];
}

export function buttonVariants(_options?: ButtonVariantOptions): string {
  return "";
}

export { Button };
