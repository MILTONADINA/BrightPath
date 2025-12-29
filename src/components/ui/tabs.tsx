/**
 * Tabs Component
 * Migrated from Radix UI to Chakra UI
 * Blueprint Compliance: Chakra UI (Line 47)
 */

import {
  Tabs as ChakraTabs,
  TabList as ChakraTabList,
  Tab as ChakraTab,
  TabPanels as ChakraTabPanels,
  TabPanel as ChakraTabPanel
} from "@chakra-ui/react";
import * as React from "react";

interface TabsProps {
  children?: React.ReactNode;
  className?: string;
  defaultValue?: string;
  value?: string;
  onValueChange?: (value: string) => void;
}

export function Tabs({ children, value, onValueChange, defaultValue, ...props }: TabsProps) {
  // Map string values to indices for Chakra v2
  const childrenArray = React.Children.toArray(children);

  // Find the list to get trigger values
  const listChild = childrenArray.find((child: any) => child.type === TabsList) as any;
  const triggerValues = listChild
    ? React.Children.toArray(listChild.props.children)
      .filter((trigger: any) => trigger.type === TabsTrigger)
      .map((trigger: any) => trigger.props.value)
    : [];

  const currentIndex = value ? triggerValues.indexOf(value) : undefined;
  const defaultIndex = defaultValue ? triggerValues.indexOf(defaultValue) : 0;

  const handleChange = (index: number) => {
    if (onValueChange && triggerValues[index]) {
      onValueChange(triggerValues[index]);
    }
  };

  // Separate list from contents to wrap contents in TabPanels
  const list = childrenArray.filter((child: any) => child.type === TabsList);
  const contents = childrenArray.filter((child: any) => child.type === TabsContent);
  const others = childrenArray.filter((child: any) => child.type !== TabsList && child.type !== TabsContent);

  return (
    <ChakraTabs
      index={currentIndex !== -1 && currentIndex !== undefined ? currentIndex : undefined}
      defaultIndex={defaultIndex !== -1 ? defaultIndex : 0}
      onChange={handleChange}
      variant="enclosed"
      {...props}
    >
      {list}
      {others}
      <ChakraTabPanels>
        {contents}
      </ChakraTabPanels>
    </ChakraTabs>
  );
}

export const TabsList = ({ children, ...props }: any) => (
  <ChakraTabList {...props}>{children}</ChakraTabList>
);

export const TabsTrigger = ({ value, children, ...props }: any) => (
  <ChakraTab {...props}>{children}</ChakraTab>
);

export const TabsContent = ({ value, children, ...props }: any) => {
  return <ChakraTabPanel p={0} {...props}>{children}</ChakraTabPanel>;
};
