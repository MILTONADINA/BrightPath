/**
 * Collapsible Component  
 * Migrated from Chakra UI to MUI
 */

import Collapse from "@mui/material/Collapse";
import Box from "@mui/material/Box";
import type { SxProps, Theme } from "@mui/material/styles";
import * as React from "react";

interface CollapsibleContextType {
  isOpen: boolean;
  toggle: () => void;
}

const CollapsibleContext = React.createContext<CollapsibleContextType>({
  isOpen: false,
  toggle: () => {},
});

export interface CollapsibleProps {
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  children: React.ReactNode;
  defaultOpen?: boolean;
}

export const Collapsible: React.FC<CollapsibleProps> = ({
  open,
  onOpenChange,
  children,
  defaultOpen = false,
}) => {
  const [internalOpen, setInternalOpen] = React.useState(defaultOpen);
  
  const isOpen = open !== undefined ? open : internalOpen;

  const toggle = () => {
    const newValue = !isOpen;
    if (open === undefined) {
      setInternalOpen(newValue);
    }
    onOpenChange?.(newValue);
  };

  return (
    <CollapsibleContext.Provider value={{ isOpen, toggle }}>
      <Box>{children}</Box>
    </CollapsibleContext.Provider>
  );
};

export const CollapsibleTrigger: React.FC<{ children: React.ReactNode; asChild?: boolean; className?: string; sx?: SxProps<Theme> }> = ({ 
  children, 
  asChild,
  className,
  ...props 
}) => {
  const { toggle } = React.useContext(CollapsibleContext);
  
  if (asChild && React.isValidElement(children)) {
    return React.cloneElement(children as React.ReactElement<React.HTMLAttributes<HTMLElement>>, {
      onClick: toggle,
    });
  }

  return (
    <Box 
      component="button" 
      type="button"
      onClick={toggle}
      className={className}
      {...props}
    >
      {children}
    </Box>
  );
};

export const CollapsibleContent: React.FC<{
  children: React.ReactNode;
  className?: string;
  /** Layout for the revealed content; applied inside the Collapse so the height animation is untouched. */
  sx?: SxProps<Theme>;
}> = ({ 
  children,
  className,
  sx,
  ...props 
}) => {
  const { isOpen } = React.useContext(CollapsibleContext);
  
  return (
    <Collapse in={isOpen} className={className} {...props}>
      {sx ? <Box sx={sx}>{children}</Box> : children}
    </Collapse>
  );
};
