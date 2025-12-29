/**
 * Toggle Group Component
 * Migrated from Radix UI to Chakra UI
 * Blueprint Compliance: Chakra UI (Line 47)
 */

import { Box } from "@chakra-ui/react";
import * as React from "react";

export interface ToggleGroupProps {
  type?: "single" | "multiple";
  value?: string | string[];
  onValueChange?: (value: string | string[]) => void;
  children: React.ReactNode;
}

interface ToggleGroupItemProps {
  children?: React.ReactNode;
  value?: string;
  onClick?: () => void;
  className?: string;
}

export const ToggleGroup = ({ children, ...props }: ToggleGroupProps) => {
  return <Box display="flex" gap={2} {...props}>{children}</Box>;
};

export const ToggleGroupItem = ({ children, ...props }: ToggleGroupItemProps) => {
  return <button {...props}>{children}</button>;
};
