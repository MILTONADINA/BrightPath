import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import type { CurrentEmploymentTransitionResponseDto } from './dto/employment-current-transition.dto';

/**
 * PROVISIONAL (J082): "current" is the transition with the latest effective
 * date that is not after today (UTC); a future-dated one is not yet current.
 */
@Injectable()
export class EmploymentCurrentTransitionService {
  constructor(private readonly prisma: PrismaService) {}

  async current(
    tenantId: string,
    organizationIds: string[],
    staffId: string,
  ): Promise<CurrentEmploymentTransitionResponseDto> {
    const school = { in: organizationIds };
    const member = await this.prisma.staff.findFirst({
      where: {
        id: staffId,
        tenant_id: tenantId,
        organization_id: school,
        deleted_at: null,
      },
      select: { id: true },
    });
    if (!member) throw new NotFoundException('Staff member not found');
    const today = new Date(new Date().toISOString().slice(0, 10));
    const rows = await this.prisma.employment_transitions.findMany({
      where: {
        tenant_id: tenantId,
        organization_id: school,
        staff_id: staffId,
        effective_date: { lte: today },
      },
      select: { id: true, transition_type: true, effective_date: true },
      orderBy: [{ effective_date: 'desc' }, { created_at: 'desc' }],
      take: 1,
    });
    const latest = rows[0];
    return {
      current: latest
        ? {
            id: latest.id,
            transition_type: latest.transition_type,
            effective_date: latest.effective_date.toISOString().slice(0, 10),
          }
        : null,
    };
  }
}
