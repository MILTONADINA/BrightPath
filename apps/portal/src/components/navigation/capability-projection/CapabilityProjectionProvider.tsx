import type { ReactNode } from 'react';
import { ProjectionKeyContext } from './projectionKeyContext';

export interface CapabilityProjectionProviderProps {
  /**
   * Server-authorized context: principal + tenant + leaf school. A change
   * purges and re-fetches before anything renders. null = signed out.
   */
  contextKey: string | null;
  children: ReactNode;
}

export function CapabilityProjectionProvider({ contextKey, children }: CapabilityProjectionProviderProps) {
  return <ProjectionKeyContext.Provider value={contextKey}>{children}</ProjectionKeyContext.Provider>;
}
