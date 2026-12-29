import type { Provider } from '@nestjs/common';
import { ALUMNI_DM_CAPABILITY_GRANTS } from './alumni-dm-capability-grants.port';
import { ALUMNI_EVENT_GRANT_SOURCE } from './alumni-event-capability.guard';
import {
  StoredAlumniDmCapabilityGrants,
  StoredAlumniEventGrantSource,
  storedAlumniJobsCapability,
} from './alumni-stored-grant.sources';
import {
  ALUMNI_JOBS_COMMUNITY_PORTS,
  AlumniJobsCommunityPorts,
  UNCONFIGURED_ALUMNI_JOBS_COMMUNITY_PORTS,
} from './alumni-jobs-community.ports';
import { PrismaService } from '../prisma/prisma.service';

/** Where the feature 45 and feature 46 capability grants are read from. */
export const ALUMNI_DM_GRANT_PROVIDER: Provider = {
  provide: ALUMNI_DM_CAPABILITY_GRANTS,
  useClass: StoredAlumniDmCapabilityGrants,
};

export const ALUMNI_EVENT_GRANT_PROVIDER: Provider = {
  provide: ALUMNI_EVENT_GRANT_SOURCE,
  useClass: StoredAlumniEventGrantSource,
};

/** Feature 47. Its other ports stay unconfigured. */
export const ALUMNI_JOBS_GRANT_PROVIDER = {
  provide: ALUMNI_JOBS_COMMUNITY_PORTS,
  inject: [PrismaService],
  useFactory: (prisma: PrismaService): AlumniJobsCommunityPorts => ({
    ...UNCONFIGURED_ALUMNI_JOBS_COMMUNITY_PORTS,
    hasCapability: storedAlumniJobsCapability(prisma),
  }),
};
