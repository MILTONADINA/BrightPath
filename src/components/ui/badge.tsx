import * as React from "react";
import Chip, { ChipProps } from "@mui/material/Chip";

type BadgeVariant =
  | "default"
  | "secondary"
  | "destructive"
  | "outline"
  | "success"
  | "warning";

export interface BadgeProps
  extends Omit<React.HTMLAttributes<HTMLDivElement>, "color"> {
  variant?: BadgeVariant;
  className?: string;
  children?: React.ReactNode;
}

// Maps our variant names to MUI Chip props
function variantToChipProps(variant: BadgeVariant = "default"): Pick<ChipProps, "color" | "variant"> {
  switch (variant) {
    case "default":
      return { color: "primary", variant: "filled" };
    case "secondary":
      return { color: "secondary", variant: "filled" };
    case "destructive":
      return { color: "error", variant: "filled" };
    case "outline":
      return { color: "default", variant: "outlined" };
    case "success":
      return { color: "success", variant: "filled" };
    case "warning":
      return { color: "warning", variant: "filled" };
    default:
      return { color: "primary", variant: "filled" };
  }
}

const Badge = React.forwardRef<HTMLDivElement, BadgeProps>(
  ({ className, variant = "default", children, style, ...rest }, ref) => {
    const chipProps = variantToChipProps(variant);

    // Strip HTML-only props that Chip doesn't accept but BadgeProps inherits
    // (onClick, onMouseEnter, etc. are fine — Chip forwards them)
    const {
      // These are not valid on Chip — consume silently
      onCopy, onCut, onPaste, onCompositionEnd, onCompositionStart,
      onCompositionUpdate, onKeyDown, onKeyUp, onFocus, onBlur,
      onMouseDown, onMouseEnter, onMouseLeave, onMouseMove, onMouseOut,
      onMouseOver, onMouseUp, onTouchCancel, onTouchEnd, onTouchMove,
      onTouchStart, onScroll, onWheel, onPointerDown, onPointerMove,
      onPointerUp, onPointerCancel, onPointerEnter, onPointerLeave,
      onPointerOver, onPointerOut, onGotPointerCapture, onLostPointerCapture,
      onDrag, onDragEnd, onDragEnter, onDragExit, onDragLeave, onDragOver,
      onDragStart, onDrop, onContextMenu, onDoubleClick,
      ...domProps
    } = rest;

    return (
      <Chip
        {...chipProps}
        ref={ref as React.Ref<HTMLDivElement>}
        label={children}
        className={className}
        size="small"
        style={style}
        onClick={(domProps as { onClick?: React.MouseEventHandler<HTMLDivElement> }).onClick}
        sx={{
          fontWeight: 600,
          fontSize: "0.75rem",
          height: "auto",
          minHeight: 20,
          "& .MuiChip-label": {
            px: 1.25,
            py: 0.25,
          },
        }}
      />
    );
  }
);

Badge.displayName = "Badge";

// No-op shim — preserves the export name for any consumers that import it
// without using cva or Tailwind
const badgeVariants = (_options?: { variant?: BadgeVariant }): string => "";

export { Badge, badgeVariants };
