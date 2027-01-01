/**
 * Feature 32 FR-007: the school's recruitment policy versions. A person drafts
 * one; another person publishes it. Only the newest version is offered for
 * publication. Keyed by school, so no page of another school's list is shown.
 */
import { useAuth } from '@/contexts/AuthContext';
import { PolicyVersions } from './components/PolicyVersions';

export default function RecruitmentPolicies() {
  const { getCurrentOrganizationId } = useAuth();
  const organizationId = getCurrentOrganizationId();
  return <PolicyVersions key={organizationId ?? 'none'} organizationId={organizationId ?? null} />;
}
