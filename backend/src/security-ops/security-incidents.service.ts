import { Injectable, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateIncidentDto, IncidentQueryDto } from './dto/security-ops.dto';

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

  async create(data: CreateIncidentDto, userId: string) {
    const tenantId = await this.getUserTenant(userId);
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

    if (data.id) {
      // Idempotent offline replay: upsert on the client-supplied id, scoped to
      // the tenant on update so a guessed id can't overwrite another tenant.
      const existing = await this.prisma.security_incidents.findFirst({
        where: { id: data.id, tenant_id: tenantId },
        select: { id: true },
      });
      if (existing) {
        return this.prisma.security_incidents.update({
          where: { id: data.id },
          data: { ...payload, updated_at: now },
        });
      }
      return this.prisma.security_incidents.create({
        data: {
          id: data.id,
          tenant_id: tenantId,
          ...payload,
          created_at: now,
          updated_at: now,
        },
      });
    }

    return this.prisma.security_incidents.create({
      data: {
        tenant_id: tenantId,
        ...payload,
        created_at: now,
        updated_at: now,
      },
    });
  }

  async list(userId: string, query: IncidentQueryDto) {
    const tenantId = await this.getUserTenant(userId);
    const page = query.page ?? 1;
    const limit = query.limit ?? 25;
    const where = { tenant_id: tenantId };
    const [data, total] = await Promise.all([
      this.prisma.security_incidents.findMany({
        where,
        orderBy: [{ occurred_at: 'desc' }, { id: 'desc' }],
        skip: (page - 1) * limit,
        take: limit,
      }),
      this.prisma.security_incidents.count({ where }),
    ]);
    return { data, meta: { total, page, limit } };
  }
}
