import { DelegatedIntegrationCard } from '../DelegatedIntegrationCard';

/**
 * Google Classroom (feature 73, INV-SEC-023). The browser-built OAuth URL and
 * browser Bearer calls were removed: the backend owns the ceremony, tokens
 * and every provider read; this surface shows backend status only.
 */
export function GoogleClassroomSync() {
  return (
    <DelegatedIntegrationCard
      provider="google_classroom"
      title="Google Classroom Integration"
      description="Sync classes and grades with Google Classroom"
    />
  );
}
