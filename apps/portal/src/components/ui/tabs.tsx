/**
 * Tabs Component
 * Pure MUI implementation — no Radix UI, no Tailwind, no cn()
 * API-compatible with shadcn/ui Tabs: value/onValueChange, defaultValue
 */

import MuiTabs from "@mui/material/Tabs";
import MuiTab, { type TabProps } from "@mui/material/Tab";
import Box from "@mui/material/Box";
import type { SxProps, Theme } from "@mui/material/styles";
import * as React from "react";

// ─── Context ────────────────────────────────────────────────────────────────

interface TabsContextType {
  value: string;
  setValue: (value: string) => void;
}

const TabsContext = React.createContext<TabsContextType>({
  value: "",
  setValue: () => {},
});

// ─── Tabs (root) ─────────────────────────────────────────────────────────────

interface TabsProps {
  children?: React.ReactNode;
  className?: string;
  defaultValue?: string;
  value?: string;
  onValueChange?: (value: string) => void;
  style?: React.CSSProperties;
  sx?: SxProps<Theme>;
}

export function Tabs({
  children,
  value,
  onValueChange,
  defaultValue = "",
  className,
  style,
  sx,
}: TabsProps) {
  const [internalValue, setInternalValue] = React.useState(defaultValue);

  const currentValue = value !== undefined ? value : internalValue;

  const setValue = React.useCallback(
    (newValue: string) => {
      if (value === undefined) {
        setInternalValue(newValue);
      }
      onValueChange?.(newValue);
    },
    [value, onValueChange],
  );

  const contextValue = React.useMemo(
    () => ({ value: currentValue, setValue }),
    [currentValue, setValue],
  );

  return (
    <TabsContext.Provider value={contextValue}>
      <Box className={className} style={style} sx={[{ width: "100%" }, ...(Array.isArray(sx) ? sx : [sx])]}>
        {children}
      </Box>
    </TabsContext.Provider>
  );
}

// ─── TabsList ─────────────────────────────────────────────────────────────────

interface TabsListProps {
  children?: React.ReactNode;
  className?: string;
  style?: React.CSSProperties;
  sx?: SxProps<Theme>;
}

export function TabsList({ children, className, style, sx }: TabsListProps) {
  const { value, setValue } = React.useContext(TabsContext);

  const handleChange = (_event: React.SyntheticEvent, newValue: string) => {
    setValue(newValue);
  };

  // Use false when value is empty to avoid MUI "no matching tab" warning
  const tabValue = value || false;

  return (
    <MuiTabs
      value={tabValue}
      onChange={handleChange}
      className={className}
      style={style}
      sx={sx}
    >
      {children}
    </MuiTabs>
  );
}

// ─── TabsTrigger ──────────────────────────────────────────────────────────────

interface TabsTriggerProps {
  value: string;
  children?: React.ReactNode;
  className?: string;
  disabled?: boolean;
  style?: React.CSSProperties;
  sx?: SxProps<Theme>;
}

export function TabsTrigger({
  value,
  children,
  className,
  disabled,
  style,
  sx,
}: TabsTriggerProps) {
  // MUI Tabs only wires onChange into a direct Tab child. This wrapper is not
  // that child, so the click must select the tab through our own context.
  const { value: current, setValue } = React.useContext(TabsContext);
  // MUI consumes selected internally; its public props omit this Tabs-injected prop.
  const selectionProps: Pick<TabProps<"button", { selected: boolean }>, "selected"> = {
    selected: current === value,
  };
  return (
    <MuiTab
      value={value}
      label={children}
      className={className}
      disabled={disabled}
      style={style}
      sx={sx}
      {...selectionProps}
      onClick={() => {
        if (!disabled) setValue(value);
      }}
    />
  );
}

// ─── TabsContent ──────────────────────────────────────────────────────────────

interface TabsContentProps {
  value: string;
  children?: React.ReactNode;
  className?: string;
  style?: React.CSSProperties;
  sx?: SxProps<Theme>;
}

export function TabsContent({
  value,
  children,
  className,
  style,
  sx,
}: TabsContentProps) {
  const { value: currentValue } = React.useContext(TabsContext);

  if (currentValue !== value) {
    return null;
  }

  return (
    <Box className={className} style={style} sx={[{ pt: 1 }, ...(Array.isArray(sx) ? sx : [sx])]}>
      {children}
    </Box>
  );
}
