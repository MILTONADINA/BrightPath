import {
  type CanActivate,
  type ExecutionContext,
  ForbiddenException,
  Injectable,
  Logger,
  Scope,
  SetMetadata,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { AuthenticatedRequest } from '../../auth/authenticated-request.interface';
import { loadSessionElevation } from '../../auth/mfa-session-proof.helper';
import { requireRequestSnapshot } from '../../auth/request-authorization-snapshot.helper';
import { ActingSchoolCapabilities } from '../../auth/role-grants/acting-school-capability.helper';
import { holdsCapability } from '../../auth/role-grants/school-capability-holding.helper';
import { releaseOnStepUp } from '../../common/errors/step-up-refusal.exception';
import {
  requestGrantPrincipalId,
  requestTenantId,
} from '../../common/request-identity';
import { PrismaService } from '../../prisma/prisma.service';
import {
  LMS_EVIDENCE_OPERATIONS,
  type LmsEvidenceAuthority,
} from './lms-evidence-contract';
import {
  RECORD_DRAFT_CAPABILITY,
  type RecordFamily,
  type RecordScope,
} from './lms-record.family';

type Db = Parameters<typeof holdsCapability>[5] &
  Parameters<typeof loadSessionElevation>[0];

export type RecordAct = 'read' | 'draft' | 'publish';
const RECORD_ACT = 'lms_record_act';
export const RecordAccess = (family: RecordFamily, act: RecordAct) =>
  SetMetadata(RECORD_ACT, { family, act });

/** Who may act, asked of the stored grant at the acting school. */
@Injectable({ scope: Scope.REQUEST })
export class LmsRecordAuthority {
  private authorized?: RecordScope;
  private sessionId: string | null = null;

  constructor(
    private readonly school: ActingSchoolCapabilities,
    private readonly prisma: PrismaService,
  ) {}

  scope(): RecordScope {
    if (!this.authorized) throw new ForbiddenException();
    return this.authorized;
  }

  async admit(
    request: AuthenticatedRequest,
    family: RecordFamily,
    act: RecordAct,
  ) {
    const personId = requestGrantPrincipalId(request);
    const tenantId = requestTenantId(request);
    const schoolId = await this.school.actingSchoolId(tenantId, personId);
    const snapshot = schoolId ? requireRequestSnapshot(request) : null;
    if (!schoolId || snapshot?.subjectId !== personId) this.deny();
    this.sessionId = snapshot.sessionId;
    this.authorized = { tenantId, schoolId, personId };
    const draft = RECORD_DRAFT_CAPABILITY[family];
    const publish = LMS_EVIDENCE_OPERATIONS[family];
    if (act !== 'read') {
      await this.require(act === 'draft' ? draft : publish, this.prisma);
      return;
    }
    // Reading: either half. The drafter's half needs no factor, so ask it first.
    if (!(await this.holds(draft, this.prisma)))
      await this.require(publish, this.prisma);
  }

  /** The live grant and factor on `db`; a refusal here wrote nothing. */
  async require(capability: string, db: Db) {
    if (!(await this.holds(capability, db))) this.deny();
  }

  private async holds(capability: string, db: Db) {
    const { tenantId, schoolId, personId } = this.scope();
    const proven = !!(await loadSessionElevation(db, personId, this.sessionId));
    try {
      return await holdsCapability(
        tenantId,
        schoolId,
        capability,
        personId,
        new Date(),
        db,
        proven,
      );
    } catch (error) {
      releaseOnStepUp(error);
    }
  }

  /** The writer's port: admission is this one publish act for this person. */
  publisher(family: RecordFamily): LmsEvidenceAuthority {
    const scope = this.scope();
    return {
      isOperationAdmitted: (operation, actor, school) =>
        Promise.resolve(
          operation === LMS_EVIDENCE_OPERATIONS[family] &&
            school === scope.schoolId &&
            actor.personId === scope.personId,
        ),
      isNamedApprover: (_school, _family, _person, _tenant, tx) =>
        this.holds(LMS_EVIDENCE_OPERATIONS[family], tx),
    };
  }

  private deny(): never {
    new Logger(LmsRecordAuthority.name).warn('lms_record_grant_denied');
    throw Object.assign(new ForbiddenException(), { provenNoEffect: true });
  }
}

/** A guard, so a replayed Idempotency-Key passes the same live read. */
@Injectable()
export class LmsRecordGuard implements CanActivate {
  constructor(
    private readonly authority: LmsRecordAuthority,
    private readonly reflector: Reflector,
  ) {}

  async canActivate(context: ExecutionContext) {
    const access = this.reflector.get<{ family: RecordFamily; act: RecordAct }>(
      RECORD_ACT,
      context.getHandler(),
    );
    if (!access) throw new ForbiddenException();
    await this.authority.admit(
      context.switchToHttp().getRequest<AuthenticatedRequest>(),
      access.family,
      access.act,
    );
    return true;
  }
}
