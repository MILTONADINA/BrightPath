/**
 * Hover Card Component
 * Migrated from Chakra UI to MUI Popover with hover behavior
 */

import MuiPopover from "@mui/material/Popover";
import Box from "@mui/material/Box";
import * as React from "react";

interface HoverCardContextType {
  anchorEl: HTMLElement | null;
  setAnchorEl: (el: HTMLElement | null) => void;
  isOpen: boolean;
}

const HoverCardContext = React.createContext<HoverCardContextType>({
  anchorEl: null,
  setAnchorEl: () => {},
  isOpen: false,
});

interface HoverCardBaseProps {
  children?: React.ReactNode;
  className?: string;
}

export const HoverCard = ({ children }: HoverCardBaseProps) => {
  const [anchorEl, setAnchorEl] = React.useState<HTMLElement | null>(null);
  const isOpen = Boolean(anchorEl);

  return (
    <HoverCardContext.Provider value={{ anchorEl, setAnchorEl, isOpen }}>
      {children}
    </HoverCardContext.Provider>
  );
};

export const HoverCardTrigger = ({ children, asChild }: HoverCardBaseProps & { asChild?: boolean }) => {
  const { setAnchorEl } = React.useContext(HoverCardContext);
  const timeoutRef = React.useRef<NodeJS.Timeout | null>(null);

  const handleMouseEnter = (event: React.MouseEvent<HTMLElement>) => {
    if (timeoutRef.current) clearTimeout(timeoutRef.current);
    setAnchorEl(event.currentTarget);
  };

  const handleMouseLeave = () => {
    timeoutRef.current = setTimeout(() => {
      setAnchorEl(null);
    }, 100);
  };

  if (asChild && React.isValidElement(children)) {
    return React.cloneElement(children as React.ReactElement<React.HTMLAttributes<HTMLElement>>, {
      onMouseEnter: handleMouseEnter,
      onMouseLeave: handleMouseLeave,
    });
  }

  return (
    <Box component="span" onMouseEnter={handleMouseEnter} onMouseLeave={handleMouseLeave}>
      {children}
    </Box>
  );
};

export const HoverCardContent = ({ children, className }: HoverCardBaseProps) => {
  const { anchorEl, isOpen, setAnchorEl } = React.useContext(HoverCardContext);
  const timeoutRef = React.useRef<NodeJS.Timeout | null>(null);

  const handleMouseEnter = () => {
    if (timeoutRef.current) clearTimeout(timeoutRef.current);
  };

  const handleMouseLeave = () => {
    timeoutRef.current = setTimeout(() => {
      setAnchorEl(null);
    }, 100);
  };

  return (
    <MuiPopover
      open={isOpen}
      anchorEl={anchorEl}
      onClose={() => setAnchorEl(null)}
      anchorOrigin={{
        vertical: 'bottom',
        horizontal: 'left',
      }}
      disableRestoreFocus
      sx={{ pointerEvents: 'none' }}
      slotProps={{
        paper: {
          onMouseEnter: handleMouseEnter,
          onMouseLeave: handleMouseLeave,
          sx: { pointerEvents: 'auto' },
        },
      }}
      className={className}
    >
      <Box p={2}>
        {children}
      </Box>
    </MuiPopover>
  );
};
