import { DelegatedIntegrationCard } from '../DelegatedIntegrationCard';

/**
 * Zoom (feature 73, INV-SEC-023). The browser-built OAuth URL, the token read
 * from /integrations/provider/zoom and browser Bearer calls to the Zoom API
 * were removed: the backend owns the ceremony, tokens and provider calls.
 * Feature 72's disabled profile card stays at @/pages/integrations/ZoomIntegration.
 */
export function ZoomIntegration() {
  return (
    <DelegatedIntegrationCard
      provider="zoom"
      title="Zoom Integration"
      description="Schedule and join class meetings with Zoom"
    />
  );
}

export default ZoomIntegration;
