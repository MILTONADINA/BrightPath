/**
 * Toast Component
 * Migrated from Chakra UI to a simple custom implementation using MUI Snackbar
 */

import Snackbar from "@mui/material/Snackbar";
import Alert from "@mui/material/Alert";
import AlertTitle from "@mui/material/AlertTitle";
import * as React from "react";

export type ToastVariant = "success" | "error" | "warning" | "info";

export interface ToastOptions {
  title: string;
  description?: string;
  variant?: ToastVariant;
  duration?: number;
}

interface ToastState {
  open: boolean;
  title: string;
  description?: string;
  variant: ToastVariant;
}

// Simple toast state management
let toastCallback: ((state: ToastState) => void) | null = null;

const registerToastCallback = (callback: (state: ToastState) => void) => {
  toastCallback = callback;
};

// eslint-disable-next-line react-refresh/only-export-components
export const toaster = {
  create: ({ title, description, type = "info", duration }: { title: string; description?: string; type?: ToastVariant; duration?: number }) => {
    toastCallback?.({ open: true, title, description, variant: type });
    if (duration) {
      setTimeout(() => {
        toastCallback?.({ open: false, title: "", description: "", variant: "info" });
      }, duration);
    }
  },
};

/**
 * Custom toast hook matching previous API
 */
// eslint-disable-next-line react-refresh/only-export-components
export function useToast() {
  const toast = React.useCallback(
    ({ title, description, variant = "info", duration = 5000 }: ToastOptions) => {
      toaster.create({ title, description, type: variant, duration });
    },
    []
  );

  const success = React.useCallback((title: string, description?: string) => {
    toast({ title, description, variant: "success" });
  }, [toast]);

  const error = React.useCallback((title: string, description?: string) => {
    toast({ title, description, variant: "error" });
  }, [toast]);

  const warning = React.useCallback((title: string, description?: string) => {
    toast({ title, description, variant: "warning" });
  }, [toast]);

  const info = React.useCallback((title: string, description?: string) => {
    toast({ title, description, variant: "info" });
  }, [toast]);

  return { toast, success, error, warning, info };
}

// Toaster component
export function Toaster() {
  const [state, setState] = React.useState<ToastState>({
    open: false,
    title: "",
    description: "",
    variant: "info",
  });

  React.useEffect(() => {
    registerToastCallback(setState);
    return () => {
      toastCallback = null;
    };
  }, []);

  const handleClose = () => {
    setState((prev) => ({ ...prev, open: false }));
  };

  return (
    <Snackbar
      open={state.open}
      autoHideDuration={5000}
      onClose={handleClose}
      anchorOrigin={{ vertical: "top", horizontal: "right" }}
    >
      <Alert severity={state.variant} onClose={handleClose} sx={{ width: "100%" }}>
        {state.title && <AlertTitle>{state.title}</AlertTitle>}
        {state.description}
      </Alert>
    </Snackbar>
  );
}

// Types for compatibility with use-toast.ts
export interface ToastProps extends React.HTMLAttributes<HTMLDivElement> {
  variant?: "default" | "destructive";
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
}

export type ToastActionElement = React.ReactElement;

// Toast component for compatibility with toaster.tsx
export const Toast = React.forwardRef<HTMLDivElement, ToastProps & { children?: React.ReactNode }>(
  ({ children, ...props }, ref) => <div ref={ref} {...props}>{children}</div>
);
Toast.displayName = "Toast";

// Legacy exports for compatibility - ToastProvider is a simple wrapper, NOT an alias to Toaster
export const ToastProvider = ({ children }: { children: React.ReactNode }) => <>{children}</>;
export const ToastViewport = () => null;
export const ToastTitle = ({ children }: { children: React.ReactNode }) => <>{children}</>;
export const ToastDescription = ({ children }: { children: React.ReactNode }) => <>{children}</>;
export const ToastClose = () => null;
export const ToastAction = ({ children }: { children: React.ReactNode }) => <>{children}</>;
