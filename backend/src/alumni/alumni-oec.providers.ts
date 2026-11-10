import type { Provider } from '@nestjs/common';
import {
  ALUMNI_OEC_FLAG_READER,
  ALUMNI_OEC_GRANT_RESOLVER,
  DENY_ALL_ALUMNI_OEC_GRANTS,
  UNSIGNED_PROFILE_ALUMNI_OEC_FLAGS,
} from '../common/capabilities/alumni-onboarding-events-contribution.capabilities';

/**
 * Feature 48 providers: deny-by-default grants (OWNER-GRANT-001 undecided) and
 * the unsigned-profile flag reader (every flag off). Registered in both the
 * alumni and finance modules so their controllers resolve the same tokens.
 */
export const ALUMNI_OEC_PROVIDERS: Provider[] = [
  { provide: ALUMNI_OEC_GRANT_RESOLVER, useValue: DENY_ALL_ALUMNI_OEC_GRANTS },
  { provide: ALUMNI_OEC_FLAG_READER, useValue: UNSIGNED_PROFILE_ALUMNI_OEC_FLAGS },
];
