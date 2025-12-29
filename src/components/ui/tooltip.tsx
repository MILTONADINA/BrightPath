/**
 * Tooltip Component
 * Compatible with Chakra UI v2
 * Blueprint Compliance: Chakra UI (Line 47)
 * 
 * Note: Chakra UI v2 expects Tooltip to wrap its trigger element directly.
 * This implementation adapts the Radix-like API (Tooltip > TooltipTrigger > TooltipContent)
 * to work with Chakra's single-wrapper pattern.
 */

import { Tooltip as ChakraTooltip, Portal } from "@chakra-ui/react";
import * as React from "react";

export interface TooltipProps {
  children: React.ReactNode;
  content?: React.ReactNode;
}

// TooltipProvider is a pass-through for API compatibility
export function TooltipProvider({
  children,
  delayDuration
}: {
  children: React.ReactNode;
  delayDuration?: number;
}) {
  return <>{children}</>;
}

// In Chakra v2, we need to collect the Trigger and Content children
// and pass them to a single ChakraTooltip component

interface TooltipContextType {
  label: React.ReactNode;
  setLabel: (label: React.ReactNode) => void;
  placement: "top" | "right" | "bottom" | "left";
  setPlacement: (p: "top" | "right" | "bottom" | "left") => void;
}

const TooltipContext = React.createContext<TooltipContextType | null>(null);

export function Tooltip({ children }: { children: React.ReactNode }) {
  const [label, setLabel] = React.useState<React.ReactNode>();
  const [placement, setPlacement] = React.useState<"top" | "right" | "bottom" | "left">("top");

  return (
    <TooltipContext.Provider value={{ label, setLabel, placement, setPlacement }}>
      {children}
    </TooltipContext.Provider>
  );
}

// TooltipTrigger wraps its child with Chakra's Tooltip
export function TooltipTrigger({
  children,
  asChild
}: {
  children: React.ReactNode;
  asChild?: boolean;
}) {
  const context = React.useContext(TooltipContext);

  if (!context) {
    // Fallback if used outside of Tooltip context
    return <>{children}</>;
  }

  return (
    <ChakraTooltip
      label={context.label}
      placement={context.placement}
      hasArrow
      openDelay={100}
    >
      {children}
    </ChakraTooltip>
  );
}

// TooltipContent captures content and placement, doesn't render
export function TooltipContent({
  children,
  side = "top",
  className,
  sideOffset,
  ...props
}: {
  children: React.ReactNode;
  side?: "top" | "right" | "bottom" | "left";
  className?: string;
  sideOffset?: number;
}) {
  const context = React.useContext(TooltipContext);

  // Use layout effect to set label before render
  React.useLayoutEffect(() => {
    if (context) {
      context.setLabel(children);
      context.setPlacement(side);
    }
  }, [children, side, context]);

  // Don't render anything - Chakra handles the tooltip content
  return null;
}
