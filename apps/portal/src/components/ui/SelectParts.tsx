/**
 * Select sub-components: Trigger, Content, Value, Item, Label, Separator, etc.
 */

import * as React from 'react';
import MuiInputLabel from '@mui/material/InputLabel';
import Divider from '@mui/material/Divider';
import type { SxProps, Theme } from '@mui/material/styles';
import { SelectContext, type SelectItemDef } from './SelectContext';

// ─── SelectGroup ──────────────────────────────────────────────────────────────

export const SelectGroup = ({ children }: { children: React.ReactNode }) => <>{children}</>;

// ─── SelectValue ──────────────────────────────────────────────────────────────

interface SelectValueProps {
  placeholder?: string;
}

export const SelectValue = ({ placeholder }: SelectValueProps) => {
  const { setPlaceholder } = React.useContext(SelectContext);

  React.useEffect(() => {
    if (placeholder) {
      setPlaceholder(placeholder);
    }
  }, [placeholder, setPlaceholder]);

  return null;
};

// ─── SelectTrigger ────────────────────────────────────────────────────────────

interface SelectTriggerProps {
  children?: React.ReactNode;
  className?: string;
  id?: string;
  'aria-label'?: string;
  'aria-labelledby'?: string;
  sx?: SxProps<Theme>;
}

export const SelectTrigger = React.forwardRef<HTMLDivElement, SelectTriggerProps>(
  ({ children, id, 'aria-label': ariaLabel, 'aria-labelledby': ariaLabelledBy, sx }, _ref) => {
    const { setInputId, setAriaLabel, setLabelId, setTriggerSx } = React.useContext(SelectContext);

    React.useEffect(() => {
      if (id) setInputId(id);
    }, [id, setInputId]);

    React.useEffect(() => {
      if (ariaLabel) setAriaLabel(ariaLabel);
    }, [ariaLabel, setAriaLabel]);

    React.useEffect(() => {
      if (ariaLabelledBy) setLabelId(ariaLabelledBy);
    }, [ariaLabelledBy, setLabelId]);

    React.useEffect(() => {
      setTriggerSx(sx);
      return () => setTriggerSx(undefined);
    }, [setTriggerSx, sx]);

    return <>{children}</>;
  }
);
SelectTrigger.displayName = 'SelectTrigger';

// ─── SelectContent ────────────────────────────────────────────────────────────

interface SelectContentProps {
  children: React.ReactNode;
  className?: string;
  position?: 'popper' | 'item-aligned';
  sx?: SxProps<Theme>;
}

export const SelectContent = React.forwardRef<HTMLDivElement, SelectContentProps>(
  ({ children, sx }) => {
    const { replaceItems, setContentSx } = React.useContext(SelectContext);
    React.useEffect(() => {
      setContentSx(sx);
      return () => setContentSx(undefined);
    }, [setContentSx, sx]);
    React.useLayoutEffect(() => {
      const ordered: SelectItemDef[] = [];
      const visit = (nodes: React.ReactNode) =>
        React.Children.forEach(nodes, (child) => {
          if (!React.isValidElement(child)) return;
          if (child.type === SelectItem) {
            const props = child.props as SelectItemProps;
            ordered.push({
              value: props.value,
              label: props.children,
              disabled: props.disabled,
              sx: props.sx,
            });
            return;
          }
          visit((child.props as { children?: React.ReactNode }).children);
        });
      visit(children);
      replaceItems(ordered);
    }, [children, replaceItems]);
    return <>{children}</>;
  }
);
SelectContent.displayName = 'SelectContent';

// ─── SelectLabel ──────────────────────────────────────────────────────────────

interface SelectLabelProps {
  children: React.ReactNode;
  className?: string;
  sx?: SxProps<Theme>;
}

export const SelectLabel = React.forwardRef<HTMLLabelElement, SelectLabelProps>(
  ({ children, ...props }, ref) => (
    <MuiInputLabel ref={ref} {...props}>
      {children}
    </MuiInputLabel>
  )
);
SelectLabel.displayName = 'SelectLabel';

// ─── SelectItem ───────────────────────────────────────────────────────────────

interface SelectItemProps {
  children: React.ReactNode;
  value: string;
  disabled?: boolean;
  className?: string;
  sx?: SxProps<Theme>;
}

export const SelectItem = React.forwardRef<HTMLLIElement, SelectItemProps>(
  ({ children, value, disabled, sx }, _ref) => {
    const { registerItem, unregisterItem } = React.useContext(SelectContext);

    React.useEffect(() => {
      registerItem({ value, label: children, disabled, sx });
      return () => unregisterItem(value);
    }, [value, children, disabled, sx, registerItem, unregisterItem]);

    return null;
  }
);
SelectItem.displayName = 'SelectItem';

// ─── SelectSeparator ─────────────────────────────────────────────────────────

interface SelectSeparatorProps {
  className?: string;
}

export const SelectSeparator = React.forwardRef<HTMLHRElement, SelectSeparatorProps>(
  (_props, _ref) => <Divider />
);
SelectSeparator.displayName = 'SelectSeparator';

// ─── Scroll stubs (not needed for MUI, kept for API compatibility) ───────────

export const SelectScrollUpButton = () => null;
export const SelectScrollDownButton = () => null;
