import {
  Injectable,
  ForbiddenException,
  NotFoundException,
  ConflictException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { UpdateSecurityIncidentDto } from './dto/security-extras.dto';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import { assertSecurityPrincipalInScope } from '../security-ops/security-record-scope.helper';

const TERMINAL_STATUSES = ['resolved', 'closed'];

/**
 * SecurityIncidentsWriteService — mutation side for security incidents. Every
 * write re-asserts the target row belongs to the caller's tenant before
 * touching it (no cross-tenant edits). tenant_id is resolved from the caller's
 * profile, never from the request.
 */
@Injectable()
export class SecurityIncidentsWriteService {
  constructor(private readonly prisma: PrismaService) {}

  private async tenantOf(userId: string): Promise<string | null> {
    if (!userId) return null;
    const profile = await this.prisma.profiles.findUnique({
      where: { id: userId },
      select: { tenant_id: true },
    });
    return profile?.tenant_id ?? null;
  }

  /** Apply a partial update to an incident, tenant-scoped. */
  async update(
    callerId: string,
    incidentId: string,
    dto: UpdateSecurityIncidentDto,
    scope?: ActorOrganizationScope,
  ) {
    const tenantId = await this.tenantOf(callerId);
    if (!tenantId) throw new ForbiddenException('Tenant context required');

    const existing = await this.prisma.security_incidents.findFirst({
      where: { id: incidentId, tenant_id: tenantId },
      select: { id: true, resolved_at: true, reported_by: true },
    });
    if (!existing) throw new NotFoundException('Incident not found');
    await assertSecurityPrincipalInScope(
      this.prisma,
      tenantId,
      existing.reported_by,
      scope,
    );

    const data: Record<string, unknown> = { updated_at: new Date() };
    if (dto.title !== undefined) data.title = dto.title;
    if (dto.description !== undefined) data.description = dto.description;
    if (dto.incident_type !== undefined) data.incident_type = dto.incident_type;
    if (dto.severity !== undefined) data.severity = dto.severity;
    if (dto.location !== undefined) data.location = dto.location;
    if (dto.action_taken !== undefined) data.action_taken = dto.action_taken;
    if (dto.resolution !== undefined) data.resolution = dto.resolution;
    if (dto.status !== undefined) {
      data.status = dto.status;
      // Stamp resolution metadata the first time an incident reaches a terminal
      // state; clear it if it is reopened.
      if (TERMINAL_STATUSES.includes(dto.status)) {
        if (!existing.resolved_at) {
          const claimed = await this.prisma.security_incidents.updateMany({
            where: {
              id: incidentId,
              tenant_id: tenantId,
              resolved_at: null,
            },
            data: {
              ...data,
              resolved_at: new Date(),
              resolved_by: callerId,
            },
          });
          if (claimed.count !== 1) {
            throw new ConflictException(
              'Incident was resolved concurrently; the first resolver is preserved',
            );
          }
          return this.prisma.security_incidents.findFirst({
            where: { id: incidentId, tenant_id: tenantId },
          });
        }
      } else {
        data.resolved_at = null;
        data.resolved_by = null;
      }
    }

    return this.prisma.security_incidents.update({
      where: { id: existing.id, tenant_id: tenantId },
      data,
    });
  }
}
