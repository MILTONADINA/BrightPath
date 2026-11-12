/**
 * FR-005 build-time binding of the pure selector. Resolved once per bundle so
 * the chosen auth path cannot change between renders.
 */
import { resolvePortalSessionMode, type PortalSessionMode } from './session-mode';

export const PORTAL_SESSION_MODE: PortalSessionMode = resolvePortalSessionMode({
  productionBuild: import.meta.env.PROD,
  buildMode: import.meta.env.MODE,
  requestedMode: import.meta.env.VITE_PORTAL_SESSION_MODE,
});

export const isBffSessionMode = (): boolean => PORTAL_SESSION_MODE === 'bff';
