/**
 * Tabs Component
 * Migrated from Chakra UI to MUI
 * Uses string-based values for tab identification
 */

import MuiTabs from "@mui/material/Tabs";
import MuiTab from "@mui/material/Tab";
import Box from "@mui/material/Box";
import * as React from "react";

interface TabsProps {
  children?: React.ReactNode;
  className?: string;
  defaultValue?: string;
  value?: string;
  onValueChange?: (value: string) => void;
}

interface TabsContextType {
  value: string;
  setValue: (value: string) => void;
}

const TabsContext = React.createContext<TabsContextType>({
  value: "",
  setValue: () => {},
});

export function Tabs({ children, value, onValueChange, defaultValue = "", className, ...props }: TabsProps) {
  const [internalValue, setInternalValue] = React.useState(defaultValue);
  
  const currentValue = value !== undefined ? value : internalValue;

  const setValue = React.useCallback((newValue: string) => {
    if (value === undefined) {
      setInternalValue(newValue);
    }
    onValueChange?.(newValue);
  }, [value, onValueChange]);

  const contextValue = React.useMemo(() => ({
    value: currentValue, 
    setValue
  }), [currentValue, setValue]);

  return (
    <TabsContext.Provider value={contextValue}>
      <div className={className} {...props}>
        {children}
      </div>
    </TabsContext.Provider>
  );
}

export function TabsList({ children, className, ...props }: { children?: React.ReactNode; className?: string }) {
  const { value, setValue } = React.useContext(TabsContext);
  
  const handleChange = (_event: React.SyntheticEvent, newValue: string) => {
    setValue(newValue);
  };

  // Use the string value directly - MUI Tabs supports string values
  // Use false (no tab selected) when value is empty to avoid MUI warning
  const tabValue = value || false;

  return (
    <MuiTabs 
      value={tabValue} 
      onChange={handleChange}
      className={className}
      {...props}
    >
      {children}
    </MuiTabs>
  );
}

export function TabsTrigger({ value, children, className, ...props }: { value: string; children?: React.ReactNode; className?: string }) {
  // Pass the string value directly to MuiTab so MUI uses string-based comparison
  return (
    <MuiTab value={value} label={children} className={className} {...props} />
  );
}

export function TabsContent({ value, children, className, ...props }: { value: string; children?: React.ReactNode; className?: string }) {
  const { value: currentValue } = React.useContext(TabsContext);
  
  if (currentValue !== value) {
    return null;
  }

  return (
    <Box className={className} {...props}>
      {children}
    </Box>
  );
}
