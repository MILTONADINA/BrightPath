/**
 * Tooltip Component
 * Migrated from Chakra UI to MUI
 * Fixed: Memoized context to prevent re-renders on hover
 */

import Box from "@mui/material/Box";
import MuiTooltip from "@mui/material/Tooltip";
import type { SxProps, Theme } from "@mui/material/styles";
import * as React from "react";

export interface TooltipProps {
  children: React.ReactNode;
  content?: React.ReactNode;
}

// TooltipProvider is a pass-through for API compatibility
export function TooltipProvider({
  children,
}: {
  children: React.ReactNode;
  delayDuration?: number;
}) {
  return <>{children}</>;
}

interface TooltipContextType {
  labelRef: React.MutableRefObject<React.ReactNode>;
  placementRef: React.MutableRefObject<"top" | "right" | "bottom" | "left">;
  sxRef: React.MutableRefObject<SxProps<Theme> | undefined>;
  forceUpdate: () => void;
}

const TooltipContext = React.createContext<TooltipContextType | null>(null);

export function Tooltip({ children }: { children: React.ReactNode }) {
  const labelRef = React.useRef<React.ReactNode>(null);
  const placementRef = React.useRef<"top" | "right" | "bottom" | "left">("top");
  const sxRef = React.useRef<SxProps<Theme>>();
  const [, setTick] = React.useState(0);
  
  const forceUpdate = React.useCallback(() => {
    setTick(t => t + 1);
  }, []);

  // Memoize context value to prevent unnecessary re-renders
  const contextValue = React.useMemo(
    () => ({ labelRef, placementRef, sxRef, forceUpdate }),
    [forceUpdate]
  );

  return (
    <TooltipContext.Provider value={contextValue}>
      {children}
    </TooltipContext.Provider>
  );
}

// TooltipTrigger wraps its child with MUI's Tooltip
export function TooltipTrigger({
  children,
  asChild: _asChild // Unused but kept for API compatibility with Radix
}: {
  children: React.ReactNode;
  asChild?: boolean;
}) {
  const context = React.useContext(TooltipContext);

  if (!context) {
    // Fallback if used outside of Tooltip context
    return <>{children}</>;
  }

  // Use a div with display:contents to avoid layout interference
  // This prevents the span wrapper from causing flickering on hover transforms
  return (
    <MuiTooltip
      title={context.labelRef.current || ""}
      placement={context.placementRef.current}
      arrow
      enterDelay={100}
      enterNextDelay={50}
      disableInteractive
      slotProps={{ tooltip: { sx: context.sxRef.current } }}
    >
      <Box sx={{ display: 'contents' }}>{children}</Box>
    </MuiTooltip>
  );
}

// TooltipContent captures content and placement, doesn't render
export function TooltipContent({
  children,
  side = "top",
  sx,
}: {
  children: React.ReactNode;
  side?: "top" | "right" | "bottom" | "left";
  className?: string;
  sideOffset?: number;
  sx?: SxProps<Theme>;
}) {
  const context = React.useContext(TooltipContext);

  // Set refs synchronously (no state updates = no re-renders)
  if (context) {
    context.labelRef.current = children;
    context.placementRef.current = side;
    context.sxRef.current = sx;
  }

  // Don't render anything - MUI handles the tooltip content
  return null;
}
