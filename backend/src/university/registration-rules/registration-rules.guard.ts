import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  Logger,
} from '@nestjs/common';
import { isUUID } from 'class-validator';
import type { Prisma } from '@prisma/client';
import type { AuthenticatedRequest } from '../../auth/authenticated-request.interface';
import { loadSessionAssurance } from '../../auth/mfa-session-proof.helper';
import { requestAuthorizationSnapshot } from '../../auth/request-authorization-snapshot.helper';
import { holdsCapability } from '../../auth/role-grants/school-capability-holding.helper';
import {
  requestTenantId,
  requestGrantPrincipalId,
} from '../../common/request-identity';
import { PrismaService } from '../../prisma/prisma.service';
import {
  RULE_FAMILIES,
  type RuleActDto,
  type RuleFamily,
} from './registration-rules.dto';

export type RuleRequest = AuthenticatedRequest & {
  method: string;
  body: RuleActDto;
  params: { family: RuleFamily };
};
export function actor(req: AuthenticatedRequest, schoolId: string) {
  if (req.user.actorSub || req.user.impersonationSessionId)
    throw new ForbiddenException();
  return {
    person: requestGrantPrincipalId(req),
    scope: { tenant_id: requestTenantId(req), organization_id: schoolId },
  };
}
export async function authorize(
  tx: Prisma.TransactionClient,
  req: AuthenticatedRequest,
  schoolId: string,
  family: RuleFamily,
  action?: string,
) {
  const { person, scope } = actor(req, schoolId);
  const snapshot = await requestAuthorizationSnapshot(tx, req);
  if (snapshot?.leafSchoolId !== schoolId) throw new ForbiddenException();
  const [{ now }] = await tx.$queryRaw<
    { now: Date }[]
  >`SELECT clock_timestamp() AS now`;
  const proof = await loadSessionAssurance(
    tx,
    person,
    req.user.sessionId ?? null,
  );
  const held = (act: string) =>
    holdsCapability(
      scope.tenant_id,
      schoolId,
      `tertiary.${family}.${act}`,
      person,
      now,
      tx,
      proof.elevation !== null,
    );
  if (!(await held(action ?? 'draft')) && (action || !(await held('publish'))))
    throw new ForbiddenException();
  return now;
}
@Injectable()
export class RegistrationRulesGuard implements CanActivate {
  constructor(private readonly db: PrismaService) {}
  async canActivate(ctx: ExecutionContext) {
    const req = ctx.switchToHttp().getRequest<RuleRequest>();
    const family = req.params.family;
    const write = req.method === 'POST';
    const school = write ? req.body?.schoolId : req.query?.schoolId;
    const action = write ? req.body?.action : undefined;
    try {
      if (
        !Object.hasOwn(RULE_FAMILIES, family) ||
        typeof school !== 'string' ||
        !isUUID(school) ||
        (write && action !== 'draft' && action !== 'publish')
      )
        throw new ForbiddenException();
      await authorize(this.db, req, school, family, action);
      return true;
    } catch (error) {
      new Logger('RegistrationRules').warn('registration_rules_denied');
      if (error instanceof Error)
        Object.assign(error, { provenNoEffect: true });
      throw error;
    }
  }
}
