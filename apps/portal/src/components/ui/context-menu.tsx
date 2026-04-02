/**
 * Context Menu Component
 * Migrated from Chakra UI to MUI Menu with right-click behavior
 */

import Menu from "@mui/material/Menu";
import MenuItem from "@mui/material/MenuItem";
import Divider from "@mui/material/Divider";
import Box from "@mui/material/Box";
import * as React from "react";

interface ContextMenuContextType {
  anchorPosition: { top: number; left: number } | null;
  setAnchorPosition: (position: { top: number; left: number } | null) => void;
  onClose: () => void;
}

const ContextMenuContext = React.createContext<ContextMenuContextType>({
  anchorPosition: null,
  setAnchorPosition: () => {},
  onClose: () => {},
});

interface ContextMenuBaseProps {
  children?: React.ReactNode;
  className?: string;
}

export const ContextMenu = ({ children }: ContextMenuBaseProps) => {
  const [anchorPosition, setAnchorPosition] = React.useState<{ top: number; left: number } | null>(null);
  const onClose = () => setAnchorPosition(null);

  return (
    <ContextMenuContext.Provider value={{ anchorPosition, setAnchorPosition, onClose }}>
      {children}
    </ContextMenuContext.Provider>
  );
};

export const ContextMenuTrigger = ({ children, className }: ContextMenuBaseProps) => {
  const { setAnchorPosition } = React.useContext(ContextMenuContext);

  const handleContextMenu = (event: React.MouseEvent) => {
    event.preventDefault();
    setAnchorPosition({
      top: event.clientY,
      left: event.clientX,
    });
  };

  return (
    <Box onContextMenu={handleContextMenu} className={className}>
      {children}
    </Box>
  );
};

export const ContextMenuContent = ({ children, className }: ContextMenuBaseProps) => {
  const { anchorPosition, onClose } = React.useContext(ContextMenuContext);

  return (
    <Menu
      open={anchorPosition !== null}
      onClose={onClose}
      anchorReference="anchorPosition"
      anchorPosition={anchorPosition !== null ? anchorPosition : undefined}
      className={className}
    >
      {children}
    </Menu>
  );
};

export const ContextMenuItem = ({ children, onClick, className }: ContextMenuBaseProps & { onClick?: () => void }) => {
  const { onClose } = React.useContext(ContextMenuContext);
  return (
    <MenuItem
      onClick={() => {
        onClick?.();
        onClose();
      }}
      className={className}
    >
      {children}
    </MenuItem>
  );
};

export const ContextMenuSub = ({ children }: ContextMenuBaseProps) => <>{children}</>;
export const ContextMenuSubTrigger = ContextMenuItem;
export const ContextMenuSubContent = ContextMenuContent;
export const ContextMenuSeparator = () => <Divider />;
export const ContextMenuLabel = ({ children, className }: ContextMenuBaseProps) => (
  <Box px={2} py={0.5} fontWeight="bold" fontSize="0.75rem" color="text.secondary" className={className}>
    {children}
  </Box>
);
export const ContextMenuCheckboxItem = ContextMenuItem;
export const ContextMenuRadioGroup = ({ children }: ContextMenuBaseProps) => <>{children}</>;
export const ContextMenuRadioItem = ContextMenuItem;
export const ContextMenuShortcut = ({ children }: ContextMenuBaseProps) => (
  <Box component="span" sx={{ ml: 'auto', opacity: 0.6, fontSize: '0.75rem' }}>{children}</Box>
);
