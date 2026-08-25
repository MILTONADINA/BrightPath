import { Injectable, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateIncidentDto, IncidentQueryDto } from './dto/security-ops.dto';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import {
  assertSecurityPrincipalInScope,
  listIncidentsInScope,
} from './security-record-scope.helper';

/**
 * Security incidents service — the officer's incident report log.
 *
 * tenant_id and reported_by are ALWAYS resolved from the JWT (profiles), never
 * trusted from the body. Creates are idempotent on a client-supplied id so an
 * offline submission replays without duplicating.
 */
@Injectable()
export class SecurityIncidentsService {
  constructor(private readonly prisma: PrismaService) {}

  private async getUserTenant(userId: string): Promise<string> {
    const user = await this.prisma.profiles.findUnique({
      where: { id: userId },
      select: { tenant_id: true },
    });
    if (!user?.tenant_id) {
      throw new BadRequestException('User tenant not found');
    }
    return user.tenant_id;
  }

  async create(
    data: CreateIncidentDto,
    userId: string,
    scope?: ActorOrganizationScope,
  ) {
    const tenantId = await this.getUserTenant(userId);
    await assertSecurityPrincipalInScope(this.prisma, tenantId, userId, scope);
    const now = new Date();

    const payload = {
      incident_type: data.incident_type,
      severity: data.severity,
      title: data.title,
      description: data.description,
      location: data.location,
      occurred_at: data.occurred_at ? new Date(data.occurred_at) : now,
      action_taken: data.action_taken ?? null,
      status: 'open',
      witnesses: [] as string[],
      persons_involved: [] as string[],
      reported_by: userId,
    };

    // Idempotent offline replay: the officer's device only ever CREATES an
    // incident (this is CreateIncidentDto); investigation state — status,
    // witnesses, persons_involved, action_taken — is populated SERVER-SIDE by
    // the supervisor resolve path on the same table. R77: overwriting the row
    // with this fresh-report payload on replay silently REOPENED a resolved
    // incident (status→'open') and WIPED the investigation record (witnesses/
    // persons_involved→[]). A replay of an already-recorded id is therefore a
    // pure no-op — return the existing row untouched, never re-stamp it.
    const existing = await this.prisma.security_incidents.findFirst({
      where: { id: data.id, tenant_id: tenantId },
    });
    if (existing) {
      await assertSecurityPrincipalInScope(
        this.prisma,
        tenantId,
        existing.reported_by,
        scope,
      );
      return existing;
    }
    try {
      return await this.prisma.security_incidents.create({
        data: {
          id: data.id,
          tenant_id: tenantId,
          ...payload,
          created_at: now,
          updated_at: now,
        },
      });
    } catch (error) {
      if ((error as { code?: string })?.code === 'P2002') {
        const winner = await this.prisma.security_incidents.findFirst({
          where: { id: data.id, tenant_id: tenantId, reported_by: userId },
        });
        if (winner) return winner;
      }
      throw error;
    }
  }

  async list(
    userId: string,
    query: IncidentQueryDto,
    scope?: ActorOrganizationScope,
  ) {
    const tenantId = await this.getUserTenant(userId);
    const page = query.page ?? 1;
    const limit = query.limit ?? 25;
    return listIncidentsInScope(this.prisma, tenantId, scope, page, limit);
  }
}
