import { Injectable } from '@nestjs/common';
import { requireAppliedSchema } from '../common/pending-schema.helper';
import { PrismaService } from '../prisma/prisma.service';
import {
  COHORT_PROFILES_FEATURE,
  COHORT_PROFILES_MIGRATION,
} from './cohort-profiles-schema';
import {
  manifestTransitions,
  recentVerificationFailures,
} from './release-control-history.helper';
import {
  listCohortMembers,
  listManifests,
  type ControlPageQuery,
} from './release-control-read.helper';
import { releaseEnvironment } from './release-environment';

/** Read-only platform views of manifests and cohort membership (FR-005, FR-009). */
@Injectable()
export class ReleaseControlReadService {
  constructor(private readonly prisma: PrismaService) {}

  manifests(query: ControlPageQuery) {
    return requireAppliedSchema(
      COHORT_PROFILES_FEATURE,
      COHORT_PROFILES_MIGRATION,
      async () => {
        const page = await listManifests(
          this.prisma,
          releaseEnvironment(),
          query,
        );
        const history = await manifestTransitions(
          this.prisma,
          page.items.map((m) => m.id),
        );
        return {
          ...page,
          items: page.items.map((m) => ({
            ...m,
            transitions: history.get(m.id) ?? [],
          })),
          verification_failures: await recentVerificationFailures(this.prisma),
        };
      },
    );
  }

  cohorts(query: ControlPageQuery) {
    return requireAppliedSchema(
      COHORT_PROFILES_FEATURE,
      COHORT_PROFILES_MIGRATION,
      () => listCohortMembers(this.prisma, query),
    );
  }
}
