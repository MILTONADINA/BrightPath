/**
 * Tooltip Component
 * Migrated from Chakra UI to MUI
 */

import MuiTooltip from "@mui/material/Tooltip";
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

// TooltipTrigger wraps its child with MUI's Tooltip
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
    <MuiTooltip
      title={context.label || ""}
      placement={context.placement}
      arrow
      enterDelay={100}
    >
      <span>{children}</span>
    </MuiTooltip>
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

  // Don't render anything - MUI handles the tooltip content
  return null;
}
