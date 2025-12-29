/**
 * Toast Component
 * Migrated from Radix UI to Chakra UI
 * Blueprint Compliance: Chakra UI (Line 47)
 */

import { createToaster, Toaster as ChakraToaster } from "@chakra-ui/react";
import { useCallback } from "react";

export type ToastVariant = "success" | "error" | "warning" | "info";

export interface ToastOptions {
  title: string;
  description?: string;
  variant?: ToastVariant;
  duration?: number;
}

// Create toaster instance
// eslint-disable-next-line react-refresh/only-export-components
export const toaster = createToaster({
  placement: "bottom-end",
  pauseOnPageIdle: true,
});

/**
 * Custom toast hook matching Radix UI API  
 */
// eslint-disable-next-line react-refresh/only-export-components
export function useToast() {
  const toast = useCallback(
    ({ title, description, variant = "info", duration = 5000 }: ToastOptions) => {
      return toaster.create({
        title,
        description,
        type: variant,
        duration,
      });
    },
    []
  );

  const success = useCallback(
    (title: string, description?: string) => {
      toast({ title, description, variant: "success" });
    },
    [toast]
  );

  const error = useCallback(
    (title: string, description?: string) => {
      toast({ title, description, variant: "error" });
    },
    [toast]
  );

  const warning = useCallback(
    (title: string, description?: string) => {
      toast({ title, description, variant: "warning" });
    },
    [toast]
  );

  const info = useCallback(
    (title: string, description?: string) => {
      toast({ title, description, variant: "info" });
    },
    [toast]
  );

  return {
    toast,
    success,
    error,
    warning,
    info,
  };
}

// Toaster component
export function Toaster() {
  return <ChakraToaster toaster={toaster} />;
}

// Legacy exports for compatibility
export const ToastProvider = Toaster;
export const ToastViewport = () => null; // Chakra handles this internally
export const ToastTitle = ({ children }: { children: React.ReactNode }) => <>{children}</>;
export const ToastDescription = ({ children }: { children: React.ReactNode }) => <>{children}</>;
export const ToastClose = () => null; // Chakra handles close button
export const ToastAction = ({ children }: { children: React.ReactNode }) => <>{children}</>;
