import { Injectable } from '@nestjs/common';
import type { AuthenticatedRequest } from '../../auth/authenticated-request.interface';
import { LmsLifecycleScope } from '../lms-lifecycle-scope.service';
import type { EvidenceReader } from './lms-evidence-reads.service';

/** The evidence writer's actor, only after the route's school check. */
@Injectable()
export class LmsEvidenceActors {
  constructor(private readonly scope: LmsLifecycleScope) {}

  async resolve(
    request: AuthenticatedRequest,
    schoolId: string,
  ): Promise<EvidenceReader> {
    const actor = await this.scope.resolve(request, schoolId);
    return {
      tenantId: actor.tenantId,
      personId: actor.personId,
      schoolId,
      organizationIds: [schoolId],
    };
  }
}
