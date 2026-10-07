/**
 * INV-AUTHZ-034 — what a route guard renders when the release does not admit a
 * route, or when we could not find out. Lazy-loaded by the guards, so a build
 * with profile-driven navigation off never loads it.
 *
 * "Not available" is a statement about the release; "could not check" is about
 * us and is retryable. They are different components on purpose: an outage must
 * never read as an empty release (INV-TRUTH-001).
 */
import { RoleBasedLayout } from '@/components/layout/RoleBasedLayout';
import { ErrorState } from '@/components/shared/ErrorState';
import { useAuth } from '@/contexts/AuthContext';
import { useRoleNavigation } from '@/hooks/useRoleNavigation';
import type { RouteRelease } from '@/hooks/useReleaseAdmission';
import { ReleaseNotAvailable } from './ReleaseNotAvailable';

export type BlockedRouteRelease = Extract<RouteRelease, { kind: 'denied' | 'error' }>;

interface ReleaseRouteStateProps {
  release: BlockedRouteRelease;
  /** Wrap the state in the application shell (sidebar and header). */
  withLayout?: boolean;
}

export function ReleaseRouteState({ release, withLayout = true }: ReleaseRouteStateProps) {
  // Offer the first page the user can still open; navigation already excludes
  // everything the release does not admit.
  const { navigationItems } = useRoleNavigation();
  const { signOut } = useAuth();
  // Inside the shell the user menu already offers sign-out; outside it (setup
  // and onboarding pages) this state is the only place to leave from.
  const onSignOut = withLayout ? undefined : () => void signOut();
  const content =
    release.kind === 'error' ? (
      <ErrorState
        title="Unable to check what's available"
        message="We couldn't confirm which parts of BrightPath are available in this release. Retry before continuing."
        retry={release.retry}
      />
    ) : (
      <ReleaseNotAvailable
        reason={release.reason}
        homeHref={navigationItems[0]?.href}
        onSignOut={onSignOut}
      />
    );
  return withLayout ? <RoleBasedLayout>{content}</RoleBasedLayout> : content;
}

export default ReleaseRouteState;
