/**
 * Tabs Component
 * Migrated from Chakra UI to MUI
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
  triggerValues: string[];
  registerTrigger: (value: string) => void;
}

const TabsContext = React.createContext<TabsContextType>({
  value: "",
  setValue: () => {},
  triggerValues: [],
  registerTrigger: () => {},
});

export function Tabs({ children, value, onValueChange, defaultValue = "", className, ...props }: TabsProps) {
  const [internalValue, setInternalValue] = React.useState(defaultValue);
  const [triggerValues, setTriggerValues] = React.useState<string[]>([]);
  
  const currentValue = value !== undefined ? value : internalValue;

  const setValue = (newValue: string) => {
    if (value === undefined) {
      setInternalValue(newValue);
    }
    onValueChange?.(newValue);
  };

  const registerTrigger = (triggerValue: string) => {
    setTriggerValues(prev => prev.includes(triggerValue) ? prev : [...prev, triggerValue]);
  };

  return (
    <TabsContext.Provider value={{ value: currentValue, setValue, triggerValues, registerTrigger }}>
      <div className={className} {...props}>
        {children}
      </div>
    </TabsContext.Provider>
  );
}

export function TabsList({ children, className, ...props }: { children?: React.ReactNode; className?: string }) {
  const { value, setValue, triggerValues } = React.useContext(TabsContext);
  
  const handleChange = (_event: React.SyntheticEvent, newValue: number) => {
    if (triggerValues[newValue]) {
      setValue(triggerValues[newValue]);
    }
  };

  const currentIndex = triggerValues.indexOf(value);

  // Use false when no valid tab is found - MUI Tabs accepts false to indicate no selection
  // This prevents the "value 0 does not match any children" warning during initial render
  const tabValue = currentIndex >= 0 ? currentIndex : (triggerValues.length > 0 ? 0 : false);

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
  const { registerTrigger } = React.useContext(TabsContext);
  
  React.useEffect(() => {
    registerTrigger(value);
  }, [value, registerTrigger]);

  return (
    <MuiTab label={children} className={className} {...props} />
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
