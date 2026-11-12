import { DelegatedIntegrationCard } from '../DelegatedIntegrationCard';

/**
 * Microsoft Teams (feature 73, INV-SEC-023). The browser-built OAuth URL and
 * browser Bearer calls to Microsoft Graph were removed: the backend owns the
 * ceremony, tokens and every provider call.
 */
export function TeamsIntegration() {
  return (
    <DelegatedIntegrationCard
      provider="microsoft_teams"
      title="Microsoft Teams Integration"
      description="Collaborate with students and staff via Teams"
    />
  );
}
