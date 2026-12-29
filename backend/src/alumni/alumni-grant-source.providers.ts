import type { Provider } from '@nestjs/common';
import {
  ALUMNI_DM_CAPABILITY_GRANTS,
  DenyAllAlumniDmCapabilityGrants,
} from './alumni-dm-capability-grants.port';
import {
  ALUMNI_EVENT_GRANT_SOURCE,
  DenyAllAlumniEventGrantSource,
} from './alumni-event-capability.guard';

/** Where the feature 45 and feature 46 capability grants are read from. */
export const ALUMNI_DM_GRANT_PROVIDER: Provider = {
  provide: ALUMNI_DM_CAPABILITY_GRANTS,
  useClass: DenyAllAlumniDmCapabilityGrants,
};

export const ALUMNI_EVENT_GRANT_PROVIDER: Provider = {
  provide: ALUMNI_EVENT_GRANT_SOURCE,
  useClass: DenyAllAlumniEventGrantSource,
};
