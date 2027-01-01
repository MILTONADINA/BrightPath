/**
 * Feature 32 FR-007: the school's recruitment policy versions. A person drafts
 * one; another person publishes it. Only the newest version is offered for
 * publication. Keyed by school, so no page of another school's list is shown.
 */
import { useAuth } from '@/contexts/AuthContext';
import { PolicyVersions } from './components/PolicyVersions';
import { useRecruitmentIntent } from './components/useRecruitmentIntent';

export default function RecruitmentPolicies() {
  const { getCurrentOrganizationId } = useAuth();
  const organizationId = getCurrentOrganizationId();
  const intents = useRecruitmentIntent();
  return (
    <PolicyVersions key={organizationId ?? 'none'} organizationId={organizationId ?? null} intents={intents} />
  );
}
