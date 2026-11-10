/**
 * Sheet Component (Drawer)
 * Migrated from Chakra UI to MUI
 * Provides a slide-out panel/drawer UI pattern
 */

import MuiDrawer from "@mui/material/Drawer";
import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import IconButton from "@mui/material/IconButton";
import CloseIcon from "@mui/icons-material/Close";
import type { SxProps, Theme } from "@mui/material/styles";
import * as React from "react";

interface SheetContextType {
  open: boolean;
  setOpen: (open: boolean) => void;
  onOpenChange?: (open: boolean) => void;
}

const SheetContext = React.createContext<SheetContextType>({
  open: false,
  setOpen: () => {},
});

interface SheetProps {
  children: React.ReactNode;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  defaultOpen?: boolean;
}

export function Sheet({
  children,
  open: controlledOpen,
  onOpenChange,
  defaultOpen = false,
}: SheetProps) {
  const [internalOpen, setInternalOpen] = React.useState(defaultOpen);
  
  // Use controlled or internal state
  const isControlled = controlledOpen !== undefined;
  const open = isControlled ? controlledOpen : internalOpen;
  
  const setOpen = React.useCallback((value: boolean) => {
    if (!isControlled) {
      setInternalOpen(value);
    }
    onOpenChange?.(value);
  }, [isControlled, onOpenChange]);

  const contextValue = React.useMemo(() => ({
    open,
    setOpen,
    onOpenChange,
  }), [open, setOpen, onOpenChange]);

  return (
    <SheetContext.Provider value={contextValue}>
      {children}
    </SheetContext.Provider>
  );
}

interface SheetTriggerProps {
  children: React.ReactNode;
  asChild?: boolean;
  className?: string;
  sx?: SxProps<Theme>;
}

export function SheetTrigger({ children, asChild, className, sx }: SheetTriggerProps) {
  const { setOpen } = React.useContext(SheetContext);
  
  const handleClick = () => setOpen(true);

  if (asChild && React.isValidElement(children)) {
    const childSx = (children as React.ReactElement<{ sx?: SxProps<Theme> }>).props.sx;
    return React.cloneElement(children as React.ReactElement<Record<string, unknown>>, {
      sx: [
        ...(Array.isArray(childSx) ? childSx : [childSx]),
        ...(Array.isArray(sx) ? sx : [sx]),
      ],
      onClick: (e: React.MouseEvent) => {
        handleClick();
        const originalOnClick = (children as React.ReactElement<Record<string, unknown>>).props?.onClick as ((e: React.MouseEvent) => void) | undefined;
        originalOnClick?.(e);
      },
    });
  }

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      handleClick();
    }
  };

  return (
    <Box
      role="button"
      tabIndex={0}
      onClick={handleClick}
      onKeyDown={handleKeyDown}
      className={className}
      sx={sx}
    >
      {children}
    </Box>
  );
}

interface SheetContentProps {
  children: React.ReactNode;
  side?: "left" | "right" | "top" | "bottom";
  className?: string;
  sx?: SxProps<Theme>;
}

export function SheetContent({ 
  children, 
  side = "right",
  className,
  sx,
}: SheetContentProps) {
  const { open, setOpen } = React.useContext(SheetContext);

  const width = side === "left" || side === "right" ? { width: { xs: '100%', sm: 400 }, maxWidth: '90vw' } : {};
  const height = side === "top" || side === "bottom" ? { height: 'auto', maxHeight: '90vh' } : {};

  return (
    <MuiDrawer
      anchor={side}
      open={open}
      onClose={() => setOpen(false)}
      PaperProps={{
        sx: [
          {
            ...width,
            ...height,
            p: 3,
            backgroundColor: 'background.default',
          },
          ...(Array.isArray(sx) ? sx : [sx]),
        ],
      }}
    >
      <Box sx={{ position: 'relative' }}>
        <IconButton
          aria-label="close"
          onClick={() => setOpen(false)}
          sx={{ position: 'absolute', right: 0, top: 0 }}
        >
          <CloseIcon />
        </IconButton>
        <Box className={className}>
          {children}
        </Box>
      </Box>
    </MuiDrawer>
  );
}

export function SheetHeader({ children, className, sx }: { children: React.ReactNode; className?: string; sx?: SxProps<Theme> }) {
  return (
    <Box mb={2} className={className} sx={sx}>
      {children}
    </Box>
  );
}

export function SheetTitle({ children, className, sx }: { children: React.ReactNode; className?: string; sx?: SxProps<Theme> }) {
  return (
    <Typography variant="h6" className={className} sx={sx}>
      {children}
    </Typography>
  );
}

export function SheetDescription({ children, className, sx }: { children: React.ReactNode; className?: string; sx?: SxProps<Theme> }) {
  return (
    <Typography variant="body2" color="text.secondary" className={className} sx={sx}>
      {children}
    </Typography>
  );
}

export function SheetFooter({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <Box mt={2} display="flex" gap={1} className={className}>
      {children}
    </Box>
  );
}

export function SheetClose({ onClick }: { onClick?: () => void }) {
  const { setOpen } = React.useContext(SheetContext);
  return (
    <IconButton
      aria-label="close"
      onClick={onClick || (() => setOpen(false))}
    >
      <CloseIcon />
    </IconButton>
  );
}

export function SheetBody({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <Box className={className}>
      {children}
    </Box>
  );
}

// Legacy export for backwards compatibility with SheetWithContent pattern
export const SheetWithContent = Sheet;
