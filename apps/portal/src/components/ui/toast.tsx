import * as React from "react";

// Removed unused legacy implementation (toaster, useToast, Toaster)
// Keeping compatibility components used by src/components/ui/toaster.tsx

// Types for compatibility with use-toast.ts
export interface ToastProps extends React.HTMLAttributes<HTMLDivElement> {
  variant?: "default" | "destructive";
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
}

export type ToastActionElement = React.ReactElement;

// Toast component for compatibility with toaster.tsx
export const Toast = React.forwardRef<HTMLDivElement, ToastProps & { children?: React.ReactNode }>(
  // variant/open/onOpenChange are toast-control props (not valid DOM attributes);
  // destructure them out so they aren't spread onto the <div> (React warns
  // "Unknown event handler property `onOpenChange`" otherwise).
  ({ children, variant, open: _open, onOpenChange: _onOpenChange, ...props }, ref) => (
    <div ref={ref} data-variant={variant} {...props}>
      {children}
    </div>
  )
);
Toast.displayName = "Toast";

// Legacy exports for compatibility - ToastProvider is a simple wrapper, NOT an alias to Toaster
export const ToastProvider = ({ children }: { children: React.ReactNode }) => <>{children}</>;
export const ToastViewport = () => null;
export const ToastTitle = ({ children }: { children: React.ReactNode }) => <>{children}</>;
export const ToastDescription = ({ children }: { children: React.ReactNode }) => <>{children}</>;
export const ToastClose = () => null;
export const ToastAction = ({ children }: { children: React.ReactNode }) => <>{children}</>;
