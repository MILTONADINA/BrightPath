import type { Provider } from '@nestjs/common';
import {
  ALUMNI_OEC_FLAG_READER,
  ALUMNI_OEC_GRANT_RESOLVER,
  DENY_ALL_ALUMNI_OEC_GRANTS,
  UNSIGNED_PROFILE_ALUMNI_OEC_FLAGS,
} from '../common/capabilities/alumni-onboarding-events-contribution.capabilities';
import {
  ALUMNI_EVENT_OPS_PORTS,
  UNCONFIGURED_EVENT_OPS_PORTS,
} from './alumni-event-ops.ports';

/**
 * Feature 48 providers: deny-by-default grants (OWNER-GRANT-001 undecided) and
 * the unsigned-profile flag reader (every flag off). Registered in both the
 * alumni and finance modules so their controllers resolve the same tokens.
 * The event-operation ports are unconfigured (deny by default): no event
 * version, audience, consent or delivery adapter exists, so every event
 * operation refuses even if a flag and a grant were present.
 */
export const ALUMNI_OEC_PROVIDERS: Provider[] = [
  { provide: ALUMNI_OEC_GRANT_RESOLVER, useValue: DENY_ALL_ALUMNI_OEC_GRANTS },
  {
    provide: ALUMNI_OEC_FLAG_READER,
    useValue: UNSIGNED_PROFILE_ALUMNI_OEC_FLAGS,
  },
  { provide: ALUMNI_EVENT_OPS_PORTS, useValue: UNCONFIGURED_EVENT_OPS_PORTS },
];
