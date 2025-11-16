/**
 * App Wrapper Component
 * Applies accessibility and RTL settings to the app
 */

import { useRTL } from "@/hooks/useRTL";
import { useAccessibility } from "@/hooks/useAccessibility";
import { ReactNode } from "react";

interface AppWrapperProps {
  children: ReactNode;
}

export function AppWrapper({ children }: AppWrapperProps) {
  // Initialize RTL support
  useRTL();

  // Initialize accessibility preferences
  useAccessibility();

  return <>{children}</>;
}

