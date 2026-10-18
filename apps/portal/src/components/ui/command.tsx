/**
 * Command Component
 * Migrated from Chakra UI to MUI
 * Note: Command palette is complex - this is a simplified version using MUI components
 */

import Box from "@mui/material/Box";
import TextField from "@mui/material/TextField";
import List from "@mui/material/List";
import ListItem from "@mui/material/ListItem";
import ListItemButton from "@mui/material/ListItemButton";
import ListSubheader from "@mui/material/ListSubheader";
import Divider from "@mui/material/Divider";
import Dialog from "@mui/material/Dialog";
import * as React from "react";

interface CommandBaseProps {
  children?: React.ReactNode;
  className?: string;
}

interface CommandDialogProps extends CommandBaseProps {
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
}

interface CommandGroupProps extends CommandBaseProps {
  heading?: React.ReactNode;
}

interface CommandItemProps extends CommandBaseProps {
  onSelect?: () => void;
  disabled?: boolean;
}

export const Command = ({ children, className, ...props }: CommandBaseProps) => (
  <Box className={className} {...props}>
    {children}
  </Box>
);

export const CommandDialog = ({ children, open, onOpenChange }: CommandDialogProps) => (
  <Dialog open={!!open} onClose={() => onOpenChange?.(false)} fullWidth maxWidth="sm">
    <Box p={2}>
      {children}
    </Box>
  </Dialog>
);

export const CommandInput = ({ placeholder, className, value, onValueChange }: { placeholder?: string; className?: string; value?: string; onValueChange?: (value: string) => void }) => (
  <TextField
    fullWidth
    placeholder={placeholder}
    variant="outlined"
    size="small"
    className={className}
    value={value}
    onChange={(e) => onValueChange?.(e.target.value)}
  />
);

export const CommandList = ({ children, className }: CommandBaseProps) => (
  <List className={className} sx={{ maxHeight: 300, overflow: "auto" }}>
    {children}
  </List>
);

export const CommandEmpty = ({ children, className }: CommandBaseProps) => (
  <Box p={4} textAlign="center" color="text.secondary" className={className}>
    {children}
  </Box>
);

export const CommandGroup = ({ heading, children, className }: CommandGroupProps) => (
  <>
    {heading && <ListSubheader className={className}>{heading}</ListSubheader>}
    {children}
  </>
);

export const CommandItem = ({ children, onSelect, disabled, className, ...props }: CommandItemProps) => (
  <ListItem disablePadding>
    <ListItemButton onClick={onSelect} disabled={disabled} className={className} {...props}>
      {children}
    </ListItemButton>
  </ListItem>
);

export const CommandSeparator = () => <Divider />;

export const CommandShortcut = ({ children, className }: CommandBaseProps) => (
  <Box component="span" sx={{ ml: 'auto', opacity: 0.6, fontSize: '0.75rem' }} className={className}>
    {children}
  </Box>
);
