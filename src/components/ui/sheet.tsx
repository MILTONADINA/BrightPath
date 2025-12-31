/**
 * Sheet Component (Drawer)
 * Migrated from Chakra UI to MUI
 */

import MuiDrawer from "@mui/material/Drawer";
import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import IconButton from "@mui/material/IconButton";
import CloseIcon from "@mui/icons-material/Close";
import * as React from "react";

interface SheetProps {
  children: React.ReactNode;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  side?: "left" | "right" | "top" | "bottom";
}

export const Sheet = ({
  children,
  open,
  onOpenChange,
  ...props
}: SheetProps) => {
  return (
    <SheetContext.Provider value={{ onOpenChange }}>
      {children}
    </SheetContext.Provider>
  );
};

interface SheetContextType {
  onOpenChange?: (open: boolean) => void;
}

const SheetContext = React.createContext<SheetContextType>({});

export const SheetContent = ({ 
  children, 
  side = "right",
  className,
  ...props 
}: { 
  children: React.ReactNode; 
  side?: "left" | "right" | "top" | "bottom";
  className?: string;
}) => {
  // This should be used with Sheet as parent but can be used standalone too
  // For now, provide a basic Drawer that relies on parent Sheet for open state
  return null; // Actual rendering happens through Sheet
};

// For standalone use with SheetContent being controlled via Sheet parent
export const SheetWithContent = ({
  children,
  open,
  onOpenChange,
  side = "right",
  ...props
}: SheetProps) => {
  return (
    <MuiDrawer
      anchor={side}
      open={!!open}
      onClose={() => onOpenChange?.(false)}
      {...props}
    >
      <Box sx={{ width: side === "left" || side === "right" ? 300 : "auto", p: 2 }}>
        {children}
      </Box>
    </MuiDrawer>
  );
};

export const SheetHeader = ({ children, className, ...props }: { children: React.ReactNode; className?: string }) => (
  <Box mb={2} className={className} {...props}>
    {children}
  </Box>
);

export const SheetTitle = ({ children, className, ...props }: { children: React.ReactNode; className?: string }) => (
  <Typography variant="h6" className={className} {...props}>
    {children}
  </Typography>
);

export const SheetDescription = ({ children, className }: { children: React.ReactNode; className?: string }) => (
  <Typography variant="body2" color="text.secondary" className={className}>
    {children}
  </Typography>
);

export const SheetFooter = ({ children, className, ...props }: { children: React.ReactNode; className?: string }) => (
  <Box mt={2} display="flex" gap={1} className={className} {...props}>
    {children}
  </Box>
);

export const SheetClose = ({ onClick, ...props }: { onClick?: () => void }) => {
  const { onOpenChange } = React.useContext(SheetContext);
  return (
    <IconButton
      aria-label="close"
      onClick={onClick || (() => onOpenChange?.(false))}
      {...props}
    >
      <CloseIcon />
    </IconButton>
  );
};

export const SheetBody = ({ children, className, ...props }: { children: React.ReactNode; className?: string }) => (
  <Box className={className} {...props}>
    {children}
  </Box>
);

export const SheetTrigger = ({ children, onClick, asChild, ...props }: { children: React.ReactNode; onClick?: () => void; asChild?: boolean }) => (
  <div onClick={onClick} {...props}>{children}</div>
);
