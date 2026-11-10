import { Injectable } from '@nestjs/common';
import { requireAppliedSchema } from '../common/pending-schema.helper';
import { PrismaService } from '../prisma/prisma.service';
import {
  COHORT_PROFILES_FEATURE,
  COHORT_PROFILES_MIGRATION,
} from './cohort-profiles-schema';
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
      () => listManifests(this.prisma, releaseEnvironment(), query),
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
