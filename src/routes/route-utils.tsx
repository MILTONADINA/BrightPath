/**
 * Route wrapper components for RBAC protection.
 * Only React components are exported from this .tsx file.
 */

import React, { Suspense } from "react";
import { RBACRoute } from "@/components/RBACRoute";
import { ErrorBoundary } from "@/components/shared/ErrorBoundary";
import { LoadingSpinner } from "@/components/shared/LoadingSpinner";

/** Wraps a lazy/eager component with RBAC, ErrorBoundary, and Suspense */
export function RBACRouteWrapper({
  path,
  Component,
}: {
  path: string;
  Component: React.LazyExoticComponent<() => JSX.Element> | React.ComponentType;
}) {
  return (
    <RBACRoute path={path}>
      <ErrorBoundary>
        <Suspense fallback={<LoadingSpinner />}>
          <Component />
        </Suspense>
      </ErrorBoundary>
    </RBACRoute>
  );
}
