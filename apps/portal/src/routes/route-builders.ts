/**
 * Shared route builder functions for route modules.
 * Non-component exports live in this .ts file to avoid react-refresh warnings.
 */

import React from "react";
import { RouteObject } from "react-router-dom";
import { RoleBasedLayout } from "@/components/layout/RoleBasedLayout";
import { RBACRouteWrapper } from "./route-utils";

/** Creates an RBAC-protected route element with Suspense + ErrorBoundary wrapping */
export function createRBACRoute(
  path: string,
  Component: React.LazyExoticComponent<() => JSX.Element> | React.ComponentType,
  teacherEntry?: string
) {
  return React.createElement(RBACRouteWrapper, { path, Component, teacherEntry });
}

/** Helper to create a standard protected route with RoleBasedLayout */
export function rbacRoute(
  path: string,
  Component: React.LazyExoticComponent<() => JSX.Element> | React.ComponentType,
  teacherEntry?: string
): RouteObject {
  return {
    path,
    element: React.createElement(RoleBasedLayout),
    children: [
      {
        index: true,
        element: createRBACRoute(path, Component, teacherEntry),
      },
    ],
  };
}

export { RoleBasedLayout };
