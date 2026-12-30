import { SetMetadata } from '@nestjs/common';

export const RELEASE_PENDING_REGISTRATION_KEY = 'releasePendingRegistration';

/**
 * INV-AUTHZ-566: the routes' requirement has no register row yet. A
 * release-restricted runtime answers the disabled 404 before any release
 * authority is consulted; development and test runtimes are unaffected. It only
 * refuses, never admits. Remove it in the change that registers the row and
 * installs the release admission (blocks-main BM-041, BM-049).
 */
export const ReleasePendingRegistration = () =>
  SetMetadata(RELEASE_PENDING_REGISTRATION_KEY, true);
