/**
 * Lazy Load Boundary Component
 * 
 * Provides a reusable Suspense boundary with loading state
 * for lazy-loaded route components.
 */

import { Suspense, ReactNode } from "react";
import { LoadingSpinner } from "./LoadingSpinner";

interface LazyLoadBoundaryProps {
  children: ReactNode;
  fallback?: ReactNode;
  minHeight?: string;
}

export function LazyLoadBoundary({ 
  children, 
  fallback,

  minHeight = "min-h-[60vh]"
}: LazyLoadBoundaryProps) {
  return (
    <Suspense 
      fallback={
        fallback || (
          <LoadingSpinner 
            size="lg" 
            text="Loading..." 
            className={minHeight}
          />
        )
      }
    >
      {children}
    </Suspense>
  );
}
