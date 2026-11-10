/**
 * Accordion Component
 * Migrated from Chakra UI to MUI
 */

import MuiAccordion from "@mui/material/Accordion";
import MuiAccordionSummary from "@mui/material/AccordionSummary";
import MuiAccordionDetails from "@mui/material/AccordionDetails";
import ExpandMoreIcon from "@mui/icons-material/ExpandMore";
import type { SxProps, Theme } from "@mui/material/styles";
import * as React from "react";

export interface AccordionProps {
  type?: "single" | "multiple";
  collapsible?: boolean;
  value?: string | string[];
  onValueChange?: (value: string | string[]) => void;
  children?: React.ReactNode;
  className?: string;
  defaultValue?: string | string[];
}

export interface AccordionItemProps {
  value: string;
  children?: React.ReactNode;
  className?: string;
  disabled?: boolean;
  sx?: SxProps<Theme>;
}

interface AccordionContextType {
  type: "single" | "multiple";
  expanded: string[];
  toggle: (value: string) => void;
}

const AccordionContext = React.createContext<AccordionContextType>({
  type: "single",
  expanded: [],
  toggle: () => {},
});

export function Accordion({ 
  type = "single", 
  collapsible = true,
  value, 
  onValueChange, 
  children, 
  className,
  defaultValue,
  ...props 
}: AccordionProps) {
  const [internalExpanded, setInternalExpanded] = React.useState<string[]>(
    defaultValue ? (Array.isArray(defaultValue) ? defaultValue : [defaultValue]) : []
  );

  const expanded = value !== undefined 
    ? (Array.isArray(value) ? value : (value ? [value] : []))
    : internalExpanded;

  const toggle = (itemValue: string) => {
    let newExpanded: string[];
    if (type === "single") {
      if (expanded.includes(itemValue) && collapsible) {
        newExpanded = [];
      } else {
        newExpanded = [itemValue];
      }
    } else {
      if (expanded.includes(itemValue)) {
        newExpanded = expanded.filter(v => v !== itemValue);
      } else {
        newExpanded = [...expanded, itemValue];
      }
    }

    if (value === undefined) {
      setInternalExpanded(newExpanded);
    }
    onValueChange?.(type === "single" ? (newExpanded[0] || "") : newExpanded);
  };

  return (
    <AccordionContext.Provider value={{ type, expanded, toggle }}>
      <div className={className} {...props}>
        {children}
      </div>
    </AccordionContext.Provider>
  );
}

export function AccordionItem({ value, children, className, disabled, sx, ...props }: AccordionItemProps) {
  const { expanded, toggle } = React.useContext(AccordionContext);
  const isExpanded = expanded.includes(value);

  return (
    <MuiAccordion 
      expanded={isExpanded} 
      onChange={() => toggle(value)}
      className={className}
      disabled={disabled}
      sx={sx}
      {...props}
    >
      {children}
    </MuiAccordion>
  );
}

export function AccordionTrigger({ children, className, sx, ...props }: { children?: React.ReactNode; className?: string; sx?: SxProps<Theme> }) {
  return (
    <MuiAccordionSummary 
      expandIcon={<ExpandMoreIcon />}
      className={className}
      sx={sx}
      {...props}
    >
      {children}
    </MuiAccordionSummary>
  );
}

export function AccordionContent({ children, className, sx, ...props }: { children?: React.ReactNode; className?: string; sx?: SxProps<Theme> }) {
  return (
    <MuiAccordionDetails className={className} sx={sx} {...props}>
      {children}
    </MuiAccordionDetails>
  );
}

export const AccordionIcon = ExpandMoreIcon;
