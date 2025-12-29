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

interface TabsListProps {
  children?: React.ReactNode;
  className?: string;
}

interface TabsTriggerProps {
  children?: React.ReactNode;
  value: string;
  className?: string;
  disabled?: boolean;
}

interface TabsContentProps {
  children?: React.ReactNode;
  value: string;
  className?: string;
}

// Helper to check React element type safely
function isElementOfType<P>(
  child: React.ReactNode,
  component: React.ComponentType<P>
): child is React.ReactElement<P> {
  return React.isValidElement(child) && child.type === component;
}

export function Tabs({ children, value, onValueChange, defaultValue, ...props }: TabsProps) {
  // Map string values to indices for Chakra v2
  const childrenArray = React.Children.toArray(children);

  // Find the list to get trigger values
  const listChild = childrenArray.find(child => isElementOfType(child, TabsList)) as React.ReactElement<TabsListProps> | undefined;
  const triggerValues: string[] = listChild
    ? React.Children.toArray(listChild.props.children)
      .filter((trigger): trigger is React.ReactElement<TabsTriggerProps> => isElementOfType(trigger, TabsTrigger))
      .map(trigger => trigger.props.value)
    : [];

  const currentIndex = value ? triggerValues.indexOf(value) : undefined;
  const defaultIndex = defaultValue ? triggerValues.indexOf(defaultValue) : 0;

  const handleChange = (index: number) => {
    if (onValueChange && triggerValues[index]) {
      onValueChange(triggerValues[index]);
    }
  };

  // Separate list from contents to wrap contents in TabPanels
  const list = childrenArray.filter(child => isElementOfType(child, TabsList));
  const contents = childrenArray.filter(child => isElementOfType(child, TabsContent));
  const others = childrenArray.filter(child => !isElementOfType(child, TabsList) && !isElementOfType(child, TabsContent));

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

export const TabsList = ({ children, ...props }: TabsListProps) => (
  <ChakraTabList {...props}>{children}</ChakraTabList>
);

export const TabsTrigger = ({ value, children, ...props }: TabsTriggerProps) => (
  <ChakraTab {...props}>{children}</ChakraTab>
);

export const TabsContent = ({ value, children, ...props }: TabsContentProps) => {
  return <ChakraTabPanel p={0} {...props}>{children}</ChakraTabPanel>;
};
