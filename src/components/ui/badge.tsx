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
      _onCopy, _onCut, _onPaste, _onCompositionEnd, _onCompositionStart,
      _onCompositionUpdate, _onKeyDown, _onKeyUp, _onFocus, _onBlur,
      _onMouseDown, _onMouseEnter, _onMouseLeave, _onMouseMove, _onMouseOut,
      _onMouseOver, _onMouseUp, _onTouchCancel, _onTouchEnd, _onTouchMove,
      _onTouchStart, _onScroll, _onWheel, _onPointerDown, _onPointerMove,
      _onPointerUp, _onPointerCancel, _onPointerEnter, _onPointerLeave,
      _onPointerOver, _onPointerOut, _onGotPointerCapture, _onLostPointerCapture,
      _onDrag, _onDragEnd, _onDragEnter, _onDragExit, _onDragLeave, _onDragOver,
      _onDragStart, _onDrop, _onContextMenu, _onDoubleClick,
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

export { Badge };
