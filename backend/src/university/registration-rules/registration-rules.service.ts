import {
  ConflictException,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import { isDeepStrictEqual } from 'node:util';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import type { AuthenticatedRequest } from '../../auth/authenticated-request.interface';
import { lockSchoolGrants } from '../../auth/role-grants/role-grant-rules.helper';
import { writeAuditWithFact } from '../../audit/integrity/audit-legacy-with-fact.helper';
import type { ReplayView } from '../../common/interceptors/idempotency.interceptor';
import { actor, authorize, type RuleRequest } from './registration-rules.guard';
import { draftTerms, terms, view, publish } from './registration-rules.terms';
import type {
  RuleActDto,
  RuleFamily,
  RuleQueryDto,
} from './registration-rules.dto';

export const ruleReplay: ReplayView = async (db, _tenant, _cached, context) => {
  const req = context?.switchToHttp().getRequest<RuleRequest>();
  // No request to judge the right by: the stored answer is not given.
  if (!req) throw conflict();
  return new RegistrationRulesService(db).record(
    req,
    req.params.family,
    req.body,
    true,
  );
};
function conflict() {
  return new ConflictException({ code: 'REGISTRATION_RULE_CONFLICT' });
}
@Injectable()
export class RegistrationRulesService {
  constructor(private readonly db: PrismaService) {}
  async history(
    req: AuthenticatedRequest,
    family: RuleFamily,
    q: RuleQueryDto,
  ) {
    const { scope, person } = actor(req, q.schoolId);
    const rows = await this.db.tertiary_rule_events.findMany({
      where: {
        ...scope,
        family,
        version: q.before ? { lt: q.before } : undefined,
      },
      orderBy: { version: 'desc' },
      take: 51,
    });
    return {
      pagination: 'LIVE_KEYSET' as const,
      items: rows.slice(0, 50).map((row) => view(row, person)),
      before: rows.length > 50 ? rows[49].version : undefined,
    };
  }
  async record(
    req: AuthenticatedRequest,
    family: RuleFamily,
    d: RuleActDto,
    replayOnly = false,
  ) {
    let attempted = false;
    try {
      const { scope, person } = actor(req, d.schoolId);
      return await this.db.$transaction(async (tx) => {
        await lockSchoolGrants(tx, scope.tenant_id, scope.organization_id);
        const now = await authorize(tx, req, d.schoolId, family, d.action);
        const draft = draftTerms(family, d);
        const store = tx.tertiary_rule_events;
        const prior = await store.findFirst({
          where: { ...scope, intent_id: d.intentId },
        });
        if (prior) {
          if (
            prior.family !== family ||
            prior.actor_id !== person ||
            prior.action !== d.action ||
            prior.version !== d.baseVersion + 1 ||
            prior.reason !== d.reason ||
            (draft && !isDeepStrictEqual(terms(prior), draft))
          )
            throw conflict();
          return view(prior, person);
        }
        if (replayOnly) throw new ForbiddenException();
        const head = await store.findFirst({
          where: { ...scope, family },
          orderBy: { version: 'desc' },
        });
        if ((head?.version ?? 0) !== d.baseVersion) throw conflict();
        if (
          !draft &&
          (!head ||
            head.action !== 'draft' ||
            !head.actor_id ||
            head.actor_id === person)
        )
          throw conflict();
        const data = draft ?? (head && terms(head));
        if (!data) throw conflict();
        attempted = true;
        const row = await store.create({
          data: {
            ...scope,
            ...data,
            family,
            action: d.action,
            actor_id: person,
            reason: d.reason,
            intent_id: d.intentId,
            version: d.baseVersion + 1,
            created_at: now,
          },
        });
        if (!draft) await publish(tx, row, now);
        await writeAuditWithFact(tx, {
          data: {
            tenant_id: scope.tenant_id,
            school_id: scope.organization_id,
            user_id: person,
            action: `tertiary.${family}.${d.action}`,
            resource_type: 'RegistrationRule',
            resource_id: row.id,
            status: 'success',
            changes: { family, version: row.version },
          },
        });
        return view(row, person);
      });
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        ['P2002', 'P2034'].includes(error.code)
      )
        throw Object.assign(conflict(), { provenNoEffect: true });
      if (!attempted && error instanceof Error)
        Object.assign(error, { provenNoEffect: true });
      throw error;
    }
  }
}
