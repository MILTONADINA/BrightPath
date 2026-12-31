/**
 * Route wrapper components for RBAC protection.
 * Only React components are exported from this .tsx file.
 */

import React, { Suspense } from "react";
import { RBACRoute } from "@/components/RBACRoute";
import { ErrorBoundary } from "@/components/shared/ErrorBoundary";
import { LoadingSpinner } from "@/components/shared/LoadingSpinner";
import { TeacherEntryGate } from "@/components/navigation/capability-projection/TeacherEntryGate";

/**
 * Wraps a lazy/eager component with RBAC, ErrorBoundary, and Suspense.
 * `teacherEntry` names the teacher navigation entry the screen belongs to: a
 * release build then mounts the screen only when that entry is offered (P1-56).
 */
export function RBACRouteWrapper({
  path,
  Component,
  teacherEntry,
}: {
  path: string;
  Component: React.LazyExoticComponent<() => JSX.Element> | React.ComponentType;
  teacherEntry?: string;
}) {
  const screen = (
    <Suspense fallback={<LoadingSpinner />}>
      <Component />
    </Suspense>
  );
  return (
    <RBACRoute path={path}>
      <ErrorBoundary>
        {teacherEntry
          ? <TeacherEntryGate href={teacherEntry} address={path}>{screen}</TeacherEntryGate>
          : screen}
      </ErrorBoundary>
    </RBACRoute>
  );
}
