/**
 * INV-AUTHZ-034 — what an empty navigation says when the release, not the
 * user's roles, is the reason it is empty. The generic empty-navigation text
 * blames role assignment, which would be untrue here.
 *
 * `short` fits the icon-only desktop rail; `title` and `body` fit the mobile
 * sheet. "Could not check" and "nothing is available" stay distinct
 * (INV-TRUTH-001): the first is our failure, the second a fact about the release.
 */
import type { ReleaseAdmissionStatus } from './release-admission-status';

export interface ReleaseEmptyNavigationCopy {
  readonly short: string;
  readonly title: string;
  readonly body: string;
}

export const RELEASE_EMPTY_NAVIGATION: Readonly<
  Partial<Record<ReleaseAdmissionStatus, ReleaseEmptyNavigationCopy>>
> = {
  loading: {
    short: 'Checking',
    title: "Checking what's available…",
    body: 'This takes a moment.',
  },
  error: {
    short: 'Retry',
    title: "We couldn't check what's available.",
    body: 'Reload the page to try again.',
  },
  nothing: {
    short: 'Not available',
    title: 'Nothing is available in this release yet.',
    body: 'Ask your administrator when it will be.',
  },
  ready: {
    short: 'Not available',
    title: 'Nothing is available to you in this release.',
    body: 'Ask your administrator if you expected to see more.',
  },
};
