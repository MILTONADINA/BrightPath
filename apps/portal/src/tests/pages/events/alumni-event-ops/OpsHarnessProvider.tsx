/**
 * Stateful alumni event operations context for the feature 48 operator-view
 * row tests (rendered by renderInOps in ops-harness.tsx).
 */
import { useCallback, useState, type ReactNode } from 'react';
import { AlumniEventOpsProvider } from '@/pages/events/alumni-event-ops/ops-shared';
import type {
  AlumniEventOpsCapability,
  AlumniEventOpsOperation,
} from '@/pages/events/alumni-event-ops/capabilities';

interface OpsHarnessProviderProps {
  eventId: string;
  organizationId: string;
  eventVersion: number;
  capabilities: AlumniEventOpsCapability[];
  children: ReactNode;
}

export function OpsHarnessProvider({
  eventId,
  organizationId,
  eventVersion,
  capabilities,
  children,
}: OpsHarnessProviderProps) {
  const [disabledOps, setDisabled] = useState<ReadonlySet<AlumniEventOpsOperation>>(new Set());
  const markDisabled = useCallback(
    (op: AlumniEventOpsOperation) => setDisabled((prev) => new Set([...prev, op])),
    [],
  );
  return (
    <AlumniEventOpsProvider
      value={{
        eventId,
        organizationId,
        eventVersion,
        capabilities: new Set(capabilities),
        disabledOps,
        markDisabled,
      }}
    >
      {children}
    </AlumniEventOpsProvider>
  );
}
