import MuiPopover from "@mui/material/Popover";
import Box, { BoxProps } from "@mui/material/Box";
import * as React from "react";

// ── Context ───────────────────────────────────────────────────────────────────

interface PopoverContextType {
  anchorEl: HTMLElement | null;
  setAnchorEl: (el: HTMLElement | null) => void;
  open: boolean;
  onClose: () => void;
}

const PopoverContext = React.createContext<PopoverContextType>({
  anchorEl: null,
  setAnchorEl: () => {},
  open: false,
  onClose: () => {},
});

// ── Popover (root) ────────────────────────────────────────────────────────────

export interface PopoverProps {
  children: React.ReactNode;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  defaultOpen?: boolean;
}

export const Popover: React.FC<PopoverProps> = ({
  children,
  open: controlledOpen,
  onOpenChange,
  defaultOpen = false,
}) => {
  const [anchorEl, setAnchorEl] = React.useState<HTMLElement | null>(null);
  const [internalOpen, setInternalOpen] = React.useState(defaultOpen);

  const isControlled = controlledOpen !== undefined;
  const open = isControlled ? controlledOpen : internalOpen;

  const handleSetAnchorEl = React.useCallback(
    (el: HTMLElement | null) => {
      setAnchorEl(el);
      const next = el !== null;
      if (!isControlled) setInternalOpen(next);
      onOpenChange?.(next);
    },
    [isControlled, onOpenChange]
  );

  const handleClose = React.useCallback(() => {
    setAnchorEl(null);
    if (!isControlled) setInternalOpen(false);
    onOpenChange?.(false);
  }, [isControlled, onOpenChange]);

  return (
    <PopoverContext.Provider
      value={{ anchorEl, setAnchorEl: handleSetAnchorEl, open, onClose: handleClose }}
    >
      {children}
    </PopoverContext.Provider>
  );
};

// ── PopoverTrigger ────────────────────────────────────────────────────────────

export interface PopoverTriggerProps {
  children: React.ReactNode;
  asChild?: boolean;
}

export const PopoverTrigger = React.forwardRef<HTMLElement, PopoverTriggerProps>(
  ({ children, asChild }, _ref) => {
    const { setAnchorEl } = React.useContext(PopoverContext);

    const handleClick = (e: React.MouseEvent<HTMLElement>) => {
      setAnchorEl(e.currentTarget);
    };

    const handleKeyDown = (e: React.KeyboardEvent<HTMLElement>) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        setAnchorEl(e.currentTarget as HTMLElement);
      }
    };

    if (asChild && React.isValidElement(children)) {
      return React.cloneElement(
        children as React.ReactElement<React.HTMLAttributes<HTMLElement>>,
        { onClick: handleClick }
      );
    }

    return (
      <Box
        component="span"
        role="button"
        tabIndex={0}
        onClick={handleClick}
        onKeyDown={handleKeyDown}
        sx={{ cursor: "pointer" }}
      >
        {children}
      </Box>
    );
  }
);

PopoverTrigger.displayName = "PopoverTrigger";

// ── PopoverContent ────────────────────────────────────────────────────────────

export interface PopoverContentProps extends Omit<BoxProps, "ref"> {
  children: React.ReactNode;
  className?: string;
  align?: "start" | "center" | "end";
  side?: "top" | "right" | "bottom" | "left";
  sideOffset?: number;
}

export const PopoverContent = React.forwardRef<HTMLDivElement, PopoverContentProps>(
  ({ children, className, align = "start", side = "bottom", sideOffset = 0, sx, ...props }, ref) => {
    const { anchorEl, open, onClose } = React.useContext(PopoverContext);
    const horizontal: "left" | "center" | "right" =
      align === "center" ? "center" : align === "end" ? "right" : "left";
    const anchorOrigin = side === "top"
      ? { vertical: "top" as const, horizontal }
      : side === "left"
      ? { vertical: "center" as const, horizontal: "left" as const }
      : side === "right"
      ? { vertical: "center" as const, horizontal: "right" as const }
      : { vertical: "bottom" as const, horizontal };
    const transformOrigin = side === "top"
      ? { vertical: "bottom" as const, horizontal }
      : side === "left"
      ? { vertical: "center" as const, horizontal: "right" as const }
      : side === "right"
      ? { vertical: "center" as const, horizontal: "left" as const }
      : { vertical: "top" as const, horizontal };

    return (
      <MuiPopover
        open={open && !!anchorEl}
        anchorEl={anchorEl}
        onClose={onClose}
        anchorOrigin={anchorOrigin}
        transformOrigin={transformOrigin}
        className={className}
      >
        <Box
          ref={ref}
          p={2}
          sx={[
            side === "top" ? { mb: `${sideOffset}px` } :
            side === "left" ? { mr: `${sideOffset}px` } :
            side === "right" ? { ml: `${sideOffset}px` } : { mt: `${sideOffset}px` },
            ...(Array.isArray(sx) ? sx : sx ? [sx] : []),
          ]}
          {...props}
        >
          {children}
        </Box>
      </MuiPopover>
    );
  }
);

PopoverContent.displayName = "PopoverContent";
