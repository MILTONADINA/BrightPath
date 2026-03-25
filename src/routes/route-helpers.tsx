/**
 * Shared helpers for route modules.
 * Centralizes the createRBACRoute helper and re-exports common dependencies.
 */

import React, { Suspense } from "react";
import { RouteObject } from "react-router-dom";
import { RBACRoute } from "@/components/RBACRoute";
import { ErrorBoundary } from "@/components/shared/ErrorBoundary";
import { LoadingSpinner } from "@/components/shared/LoadingSpinner";
import { RoleBasedLayout } from "@/components/layout/RoleBasedLayout";

/** Creates an RBAC-protected route element with Suspense + ErrorBoundary wrapping */
export function createRBACRoute(
  path: string,
  Component: React.LazyExoticComponent<() => JSX.Element> | React.ComponentType
) {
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

/** Helper to create a standard protected route with RoleBasedLayout */
export function rbacRoute(
  path: string,
  Component: React.LazyExoticComponent<() => JSX.Element> | React.ComponentType
): RouteObject {
  return {
    path,
    element: <RoleBasedLayout />,
    children: [
      {
        index: true,
        element: createRBACRoute(path, Component),
      },
    ],
  };
}

export { RoleBasedLayout };
