/**
 * Select Context and Root Component
 * Shared context for the MUI-based Select implementation
 */
/* eslint-disable react-refresh/only-export-components */

import * as React from 'react';
import Box from '@mui/material/Box';
import MuiFormControl from '@mui/material/FormControl';
import MuiSelect from '@mui/material/Select';
import MuiMenuItem from '@mui/material/MenuItem';
import KeyboardArrowDownIcon from '@mui/icons-material/KeyboardArrowDown';
import type { SxProps, Theme } from '@mui/material/styles';

// ─── Context ─────────────────────────────────────────────────────────────────

export interface SelectItemDef {
  value: string;
  label: React.ReactNode;
  disabled?: boolean;
  sx?: SxProps<Theme>;
}

export interface SelectContextValue {
  value: string;
  onValueChange: (value: string) => void;
  registerItem: (item: SelectItemDef) => void;
  unregisterItem: (value: string) => void;
  replaceItems: (items: SelectItemDef[]) => void;
  items: SelectItemDef[];
  placeholder: string;
  inputId?: string;
  labelId?: string;
  ariaLabel?: string;
  triggerSx?: SxProps<Theme>;
  contentSx?: SxProps<Theme>;
  // setters used by sub-components
  setPlaceholder: (p: string) => void;
  setInputId: (id: string) => void;
  setLabelId: (id: string) => void;
  setAriaLabel: (l: string) => void;
  setTriggerSx: (sx: SxProps<Theme> | undefined) => void;
  setContentSx: (sx: SxProps<Theme> | undefined) => void;
}

export const SelectContext = React.createContext<SelectContextValue>({
  value: '',
  onValueChange: () => {},
  registerItem: () => {},
  unregisterItem: () => {},
  replaceItems: () => {},
  items: [],
  placeholder: '',
  setPlaceholder: () => {},
  setInputId: () => {},
  setLabelId: () => {},
  setAriaLabel: () => {},
  setTriggerSx: () => {},
  setContentSx: () => {},
});

// ─── Select (root) ────────────────────────────────────────────────────────────

interface SelectProps {
  children: React.ReactNode;
  value?: string;
  defaultValue?: string;
  onValueChange?: (value: string) => void;
  disabled?: boolean;
  required?: boolean;
  className?: string;
}

export const Select = ({
  children,
  value,
  defaultValue,
  onValueChange,
  disabled,
  required,
  className,
}: SelectProps) => {
  const [internalValue, setInternalValue] = React.useState(defaultValue ?? '');
  const [items, setItems] = React.useState<SelectItemDef[]>([]);
  const [placeholder, setPlaceholder] = React.useState('');
  const [inputId, setInputId] = React.useState<string | undefined>();
  const [labelId, setLabelId] = React.useState<string | undefined>();
  const [ariaLabel, setAriaLabel] = React.useState<string | undefined>();
  const [triggerSx, setTriggerSx] = React.useState<SxProps<Theme> | undefined>();
  const [contentSx, setContentSx] = React.useState<SxProps<Theme> | undefined>();

  const currentValue = value !== undefined ? value : internalValue;

  const handleChange = React.useCallback(
    (newValue: string) => {
      if (value === undefined) {
        setInternalValue(newValue);
      }
      onValueChange?.(newValue);
    },
    [value, onValueChange]
  );

  const registerItem = React.useCallback((item: SelectItemDef) => {
    setItems((prev) => {
      const existingIndex = prev.findIndex((i) => i.value === item.value);
      if (existingIndex >= 0) {
        const existing = prev[existingIndex];
        if (existing.label === item.label && existing.disabled === item.disabled) return prev;
        const updated = [...prev];
        updated[existingIndex] = item;
        return updated;
      }
      return [...prev, item];
    });
  }, []);

  const unregisterItem = React.useCallback((itemValue: string) => {
    setItems((prev) => prev.filter((item) => item.value !== itemValue));
  }, []);

  const replaceItems = React.useCallback((next: SelectItemDef[]) => {
    setItems((prev) => {
      const unchanged =
        prev.length === next.length &&
        prev.every(
          (item, index) =>
            item.value === next[index]?.value &&
            item.label === next[index]?.label &&
            item.disabled === next[index]?.disabled
        );
      return unchanged ? prev : next;
    });
  }, []);

  const contextValue = React.useMemo<SelectContextValue>(
    () => ({
      value: currentValue,
      onValueChange: handleChange,
      registerItem,
      unregisterItem,
      replaceItems,
      items,
      placeholder,
      inputId,
      labelId,
      ariaLabel,
      triggerSx,
      contentSx,
      setPlaceholder,
      setInputId: (id: string) => setInputId(id),
      setLabelId: (id: string) => setLabelId(id),
      setAriaLabel: (l: string) => setAriaLabel(l),
      setTriggerSx,
      setContentSx,
    }),
    [
      currentValue,
      handleChange,
      registerItem,
      unregisterItem,
      replaceItems,
      items,
      placeholder,
      inputId,
      labelId,
      ariaLabel,
      triggerSx,
      contentSx,
    ]
  );

  return (
    <SelectContext.Provider value={contextValue}>
      <MuiFormControl
        fullWidth
        disabled={disabled}
        required={required}
        size="small"
        className={className}
        sx={triggerSx}
      >
        {/* Invisible render pass — collects items and trigger props */}
        <Box sx={{ display: 'none' }}>{children}</Box>

        {/* Actual MUI Select, populated from collected items */}
        <MuiSelect
          id={inputId}
          labelId={labelId}
          value={currentValue}
          onChange={(e) => handleChange(e.target.value as string)}
          required={required}
          displayEmpty
          IconComponent={KeyboardArrowDownIcon}
          inputProps={{ 'aria-label': ariaLabel }}
          MenuProps={{ slotProps: { paper: { sx: contentSx } } }}
          renderValue={(selected) => {
            if (!selected) {
              return (
                <Box component="span" sx={{ opacity: 0.54 }}>
                  {placeholder || 'Select\u2026'}
                </Box>
              );
            }
            const item = items.find((i) => i.value === selected);
            return item?.label ?? selected;
          }}
          sx={{
            '& .MuiSelect-select': {
              display: 'flex',
              alignItems: 'center',
            },
          }}
        >
          {items.map((item) => (
            <MuiMenuItem key={item.value} value={item.value} disabled={item.disabled} sx={item.sx}>
              {item.label}
            </MuiMenuItem>
          ))}
        </MuiSelect>
      </MuiFormControl>
    </SelectContext.Provider>
  );
};
