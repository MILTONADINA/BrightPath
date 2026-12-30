import { createContext, useContext } from 'react';
import type { AlumniEventOpsCapability, AlumniEventOpsOperation } from './capabilities';
import type { AlumniEventOpsContextValue } from './ops-shared';

export const AlumniEventOpsContext = createContext<AlumniEventOpsContextValue | null>(null);

export function useAlumniEventOpsContext(): AlumniEventOpsContextValue {
  const value = useContext(AlumniEventOpsContext);
  if (!value) throw new Error('Alumni event operations context is missing.');
  return value;
}

/** True only when the capability is held AND the release has not answered disabled. */
export function useOpAllowed(capability: AlumniEventOpsCapability, op: AlumniEventOpsOperation): boolean {
  const { capabilities, disabledOps } = useAlumniEventOpsContext();
  return capabilities.has(capability) && !disabledOps.has(op);
}

export const TARGET_SX = { minHeight: 48, minWidth: 48 } as const;
