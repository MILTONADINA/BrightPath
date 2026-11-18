/**
 * Feature 48 FR-001 / US-48.1: mounts the graduation outcome panel on the
 * staff /alumni page.
 *
 * Denied means absent: without 'alumni.invite' nothing renders. The panel is
 * opened with no eligibility selected because the backend exposes no
 * eligibility or invitation read (TODO in AlumniEligibilityPanel.tsx), so it
 * shows its truthful "not available in this release" state: never a zero count
 * and never a profile list derived from eligibility.
 */
import AlumniEligibilityPanel from './AlumniEligibilityPanel';
import { useAlumniOnboardingCapabilities } from './capabilities';

export default function AlumniOutcomeSection() {
  const capabilities = useAlumniOnboardingCapabilities();
  if (!capabilities.has('alumni.invite')) return null;
  return <AlumniEligibilityPanel eligibility={null} />;
}
