import { createContext } from 'react';

/**
 * Explicit capability-projection context key from
 * <CapabilityProjectionProvider>; `undefined` means no provider is mounted.
 */
export const ProjectionKeyContext = createContext<string | null | undefined>(undefined);
