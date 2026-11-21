import { Inject, Injectable, Optional } from '@nestjs/common';
import { RELEASE_ADMISSION_SET } from '../release-authority/release-admission-set.provider';
import {
  EMPTY_RELEASE_ADMISSION,
  type ReleaseAdmissionSet,
} from '../release-authority/staging-boot-policy.loader';
import {
  assertAnyRelationshipPurposeAdmitted,
  assertRelationshipPurposeAdmitted,
} from './learner-relationships-access.helper';

/** Singleton admission snapshot shared by relationship entry points. */
@Injectable()
export class RelationshipReleaseGate {
  constructor(
    @Optional()
    @Inject(RELEASE_ADMISSION_SET)
    private readonly release: ReleaseAdmissionSet = EMPTY_RELEASE_ADMISSION,
  ) {}

  purpose(purpose: string): void {
    assertRelationshipPurposeAdmitted(
      purpose,
      this.release.admitted,
      this.release.cellOverrides,
    );
  }

  any(): void {
    assertAnyRelationshipPurposeAdmitted(
      this.release.admitted,
      this.release.cellOverrides,
    );
  }
}
