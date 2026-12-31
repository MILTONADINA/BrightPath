import {
  type CanActivate,
  type ExecutionContext,
  ForbiddenException,
  Inject,
  Injectable,
  Logger,
  NotFoundException,
  Scope,
} from '@nestjs/common';
import type { AuthenticatedRequest } from '../../auth/authenticated-request.interface';
import { loadSessionElevation } from '../../auth/mfa-session-proof.helper';
import { requireRequestSnapshot } from '../../auth/request-authorization-snapshot.helper';
import {
  requestGrantPrincipalId,
  requestTenantId,
} from '../../common/request-identity';
import { PrismaService } from '../../prisma/prisma.service';
import { ActingSchoolCapabilities } from '../../auth/role-grants/acting-school-capability.helper';
import { holdsCapability } from '../../auth/role-grants/school-capability-holding.helper';
import { LMS_EVIDENCE_OPERATIONS } from './lms-evidence-contract';
import { LmsEvidenceWriter } from './lms-evidence-write.helper';
import {
  LmsMeasurementEvidenceLifecycleService,
  type RetainedMeasurement,
} from './lms-measurement-evidence-lifecycle.service';
import type { RecordMeasurementDto } from './lms-measurement.dto';

/** Release tooling alone supplies this immutable snapshot. One assignment per
 * tenant/school/reviewer; run ids identify immutable artifact + threshold versions. */
export interface MeasurementAssignment {
  tenantId: string;
  schoolId: string;
  reviewer: string;
  runs: { runId: string; baseVersion: number; retained: RetainedMeasurement }[];
}
export const MEASUREMENT_ASSIGNMENTS = Symbol('MEASUREMENT_ASSIGNMENTS');

@Injectable({ scope: Scope.REQUEST })
export class MeasurementReview implements CanActivate {
  private authorized?: MeasurementAssignment;
  private sessionId: string | null = null;

  constructor(
    @Inject(MEASUREMENT_ASSIGNMENTS)
    private readonly assignments: readonly MeasurementAssignment[],
    private readonly school: ActingSchoolCapabilities,
    private readonly prisma: PrismaService,
  ) {}

  async canActivate(context: ExecutionContext) {
    const req = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const reviewer = requestGrantPrincipalId(req);
    const tenantId = requestTenantId(req);
    const schoolId = await this.school.actingSchoolId(tenantId, reviewer);
    if (!schoolId) throw new ForbiddenException();
    const snapshot = requireRequestSnapshot(req);
    if (
      snapshot.subjectId !== reviewer ||
      !(await holdsCapability(
        tenantId,
        schoolId,
        LMS_EVIDENCE_OPERATIONS.measurement,
        reviewer,
        new Date(),
        this.prisma,
        snapshot.mfa.sessionProven === true,
      ))
    ) {
      new Logger(MeasurementReview.name).warn('measurement_grant_denied');
      throw new ForbiddenException();
    }
    this.sessionId = snapshot.mfa.sessionProven ? snapshot.sessionId : null;
    const matches = this.assignments.filter(
      (a) =>
        a.tenantId === tenantId &&
        a.schoolId === schoolId &&
        a.reviewer === reviewer,
    );
    const assignment = matches.length === 1 ? matches[0] : undefined;
    if (!assignment) {
      new Logger(MeasurementReview.name).warn('measurement_assignment_denied');
      throw new ForbiddenException();
    }
    this.authorized = assignment;
    return true;
  }

  private assignment() {
    if (!this.authorized) throw new ForbiddenException();
    return this.authorized;
  }

  list(after?: string) {
    const { runs } = this.assignment();
    const index = after ? runs.findIndex((run) => run.runId === after) : -1;
    if (after && index < 0) throw new NotFoundException();
    const start = index + 1;
    const items = runs
      .slice(start, start + 25)
      .map(({ runId, retained: { facts } }) => ({
        runId,
        journey: facts.journey,
        device: facts.deviceModel,
        network: facts.networkProfile,
        artifactHash: facts.artifactHash,
      }));
    return {
      pagination: 'LIVE_KEYSET' as const,
      items,
      nextAfter:
        start + items.length < runs.length
          ? items[items.length - 1].runId
          : null,
    };
  }

  record({ runId, reason, intentId }: RecordMeasurementDto) {
    const { tenantId, schoolId, reviewer, runs } = this.assignment();
    const matches = runs.filter((run) => run.runId === runId);
    if (matches.length !== 1) throw new NotFoundException();
    const { baseVersion, retained } = matches[0];
    // Scope admission to this one delegated operation, never open the generic
    // lifecycle authority or trust the browser with a measurement or preparer.
    const writer = new LmsEvidenceWriter(this.prisma, {
      isOperationAdmitted: (operation, actor, school) =>
        Promise.resolve(
          operation === LMS_EVIDENCE_OPERATIONS.measurement &&
            school === schoolId &&
            actor.tenantId === tenantId &&
            actor.personId === reviewer,
        ),
      isNamedApprover: async (school, family, person, tenant, tx) =>
        holdsCapability(
          tenant,
          school,
          LMS_EVIDENCE_OPERATIONS[family],
          person,
          new Date(),
          tx,
          !!(await loadSessionElevation(tx, person, this.sessionId)),
        ),
    });
    const service = new LmsMeasurementEvidenceLifecycleService(writer, {
      resolve: () => Promise.resolve(retained),
    });
    const { journey, artifactHash, thresholdsVersion } = retained.facts;
    return service.record(
      { tenantId, personId: reviewer, organizationIds: [schoolId] },
      {
        organizationId: schoolId,
        intentId,
        reason,
        baseVersion,
        evidenceRef: runId,
        preparedBy: retained.preparedBy,
        profileId: retained.profileId,
        journey,
        artifactHash,
        thresholdsVersion,
      },
    );
  }
}
