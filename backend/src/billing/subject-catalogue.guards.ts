import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Inject,
  Injectable,
} from '@nestjs/common';
import { readSnapshot } from '../auth-ceremonies/authorization-snapshot.helper';
import { isRequestSnapshot } from '../auth/request-authorization-snapshot.helper';
import { StepUpRefusal } from '../common/errors/step-up-refusal.exception';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { isUUID } from 'class-validator';
import {
  holdsCapability,
  requireSchoolCapability,
} from '../auth/role-grants/school-capability-holding.helper';
import {
  requestGrantPrincipalId,
  requestTenantId,
} from '../common/request-identity';
import { PrismaService } from '../prisma/prisma.service';
import { refusals } from './subject-catalogue.helper';
import {
  SUBJECT_CATALOGUE_APPROVERS,
  SUBJECT_CATALOGUE_APPROVER_FAMILY,
  type SubjectCatalogueApprovers,
} from './subject-catalogue.ports';

interface SchoolRequest {
  user?: { sub?: string | null; tenant_id?: string | null };
  body?: { organization_id?: unknown };
  query?: { organization_id?: unknown };
}

function sessionFactor(req: SchoolRequest) {
  const snapshot = readSnapshot(req);
  return (
    isRequestSnapshot(snapshot) &&
    snapshot.subjectId === req.user?.sub &&
    snapshot.principalTenantId === req.user?.tenant_id &&
    snapshot.mfa.sessionProven === true
  );
}

function beforeWrite(error: unknown): never {
  if (
    error instanceof DomainException &&
    error.code === ErrorCode.SECURITY_STEP_UP_REQUIRED
  )
    throw new StepUpRefusal(
      error.code,
      'A second factor is required. Nothing was written.',
    );
  throw error;
}

const refused = () =>
  new ForbiddenException('The capability for this operation is not granted.');

/** Guards run before validation, so the school id is checked here. */
function schoolOf(value: unknown): string {
  if (typeof value === 'string' && isUUID(value)) return value;
  throw refused();
}

/**
 * STRUCT-SUBJ-001: drafting needs the school's stored grant of
 * `academic.subject.write` (PROVISIONAL reading of "subject-configuration
 * capability"). A role label grants nothing.
 */
@Injectable()
export class SubjectCatalogueDraftGuard implements CanActivate {
  constructor(private readonly prisma: PrismaService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<SchoolRequest>();
    await requireSchoolCapability(
      request,
      schoolOf(request.body?.organization_id),
      'academic.subject.write',
      this.prisma,
      sessionFactor(request),
    ).catch(beforeWrite);
    return true;
  }
}

/** Check nomination even on a replay, before the interceptor can answer. */
@Injectable()
export class SubjectCataloguePublishGuard implements CanActivate {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(SUBJECT_CATALOGUE_APPROVERS)
    private readonly approvers: SubjectCatalogueApprovers,
  ) {}

  async canActivate(context: ExecutionContext) {
    const request = context.switchToHttp().getRequest<SchoolRequest>();
    const person = requestGrantPrincipalId(request);
    const school = schoolOf(request.body?.organization_id);
    const found = await this.prisma.organizations.findFirst({
      where: {
        id: school,
        tenant_id: requestTenantId(request),
        type: 'school',
      },
      select: { id: true },
    });
    if (!found) throw refusals.schoolNotFound();
    const named = await this.approvers.isNamedApprover(
      school,
      SUBJECT_CATALOGUE_APPROVER_FAMILY,
      person,
    );
    if (!named) throw refusals.approverRequired();
    return true;
  }
}

/**
 * STRUCT-SUBJ-001/002: a school's drafts are listed by the holder of a subject
 * capability at that school, or the person the school named to publish them
 * (PROVISIONAL: the approver has to find the draft without a typed id).
 */
@Injectable()
export class SubjectCatalogueReadGuard implements CanActivate {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(SUBJECT_CATALOGUE_APPROVERS)
    private readonly approvers: SubjectCatalogueApprovers,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<SchoolRequest>();
    const person = requestGrantPrincipalId(request);
    const tenant = requestTenantId(request);
    const school = schoolOf(request.query?.organization_id);
    for (const capability of [
      'academic.subject.read',
      'academic.subject.write',
    ]) {
      const held = await holdsCapability(
        tenant,
        school,
        capability,
        person,
        new Date(),
        this.prisma,
        sessionFactor(request),
      ).catch(beforeWrite);
      if (held) return true;
    }
    const named = await this.approvers.isNamedApprover(
      school,
      SUBJECT_CATALOGUE_APPROVER_FAMILY,
      person,
    );
    if (named) return true;
    throw refused();
  }
}
