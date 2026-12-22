import {
  Injectable,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { resolveTenantLocalDate } from '../../common/tenant-timezone.util';
import { RecordMilestoneProgressDto } from '../dto/institution.dto';
import {
  assertLearnerWritable,
  learnerReadScopeWhere,
} from './institution-learner-scope.helper';
import {
  assertMilestoneRecordable,
  listMilestoneDefinitions,
  withDefinitionsInForce,
} from './milestone-definitions/milestone-definition.readers';

@Injectable()
export class PrePrimaryMilestonesService {
  constructor(private readonly prisma: PrismaService) {}

  async getMilestones(userId: string, domain?: string) {
    const profile = await this.prisma.profiles.findUnique({
      where: { id: userId },
    });
    if (!profile?.tenant_id) throw new ForbiddenException('Tenant not found');

    // feature-62 SR-006: governed definitions show the version in force.
    return listMilestoneDefinitions(
      this.prisma,
      profile.tenant_id,
      userId,
      domain,
    );
  }

  async getMilestoneProgress(userId: string, studentId: string) {
    const profile = await this.prisma.profiles.findUnique({
      where: { id: userId },
    });
    if (!profile?.tenant_id) throw new ForbiddenException('Tenant not found');

    // SEC-F8-SIB: own-school staff or the live guardian only (ADR-006).
    const scope = await learnerReadScopeWhere(
      this.prisma,
      profile.tenant_id,
      userId,
      studentId,
    );
    const progress = await this.prisma.child_milestone_progress.findMany({
      where: { ...scope, student_id: studentId },
      include: { developmental_milestones: true },
      orderBy: { observed_date: 'desc' },
      take: 100,
    });
    return withDefinitionsInForce(this.prisma, profile.tenant_id, progress);
  }

  async recordMilestoneProgress(
    userId: string,
    data: RecordMilestoneProgressDto,
  ) {
    const profile = await this.prisma.profiles.findUnique({
      where: { id: userId },
    });
    if (!profile?.tenant_id) throw new ForbiddenException('Tenant not found');

    const staff = await this.prisma.staff.findFirst({
      where: { user_id: userId, tenant_id: profile.tenant_id },
    });
    // assessed_by FKs staff.id (SetNull, nullable). An unlinked recorder must
    // store null, not the auth/profile id, which would violate the staff FK.
    const staffId = staff?.id ?? null;

    // Canonical student-ownership validation (grades-tenant-guard rule): the
    // body student_id is attacker-controlled, so confirm it belongs to the
    // caller's tenant before any write. Otherwise a foreign (student_id,
    // milestone_id) pair would upsert another tenant's progress row. 404 on miss
    // (no existence leak). SEC-F8-SIB: and to one of the caller's schools.
    await assertLearnerWritable(
      this.prisma,
      profile.tenant_id,
      userId,
      data.student_id,
    );

    // Cross-tenant FK guard: milestone_id is attacker-controlled and Prisma
    // bypasses RLS, so confirm the milestone is the caller's before the write.
    // Otherwise getMilestoneProgress's include:{developmental_milestones} would
    // leak a foreign tenant's milestone definition. 404 on miss (no leak).
    const milestone = await this.prisma.developmental_milestones.findFirst({
      where: { id: data.milestone_id, tenant_id: profile.tenant_id },
      select: { id: true },
    });
    if (!milestone) throw new NotFoundException('Milestone not found');
    await assertMilestoneRecordable(
      this.prisma,
      profile.tenant_id,
      data.milestone_id,
      data.student_id,
    );

    const existing = await this.prisma.child_milestone_progress.findFirst({
      where: {
        student_id: data.student_id,
        milestone_id: data.milestone_id,
        tenant_id: profile.tenant_id,
      },
    });

    // observed_date is @db.Date (calendar day). The old `new Date()` fallback
    // stamped the raw UTC instant, which Postgres truncates to the UTC day —
    // one day EARLY near tenant-local midnight for UTC+ (African) tenants.
    // The sibling write on this same table (portal-compat recordMilestoneProgress)
    // already stores the tenant-local calendar date; reuse its helper. A
    // client-supplied date-only string is honored as-is.
    const observedDate = data.observed_date
      ? new Date(data.observed_date)
      : await resolveTenantLocalDate(this.prisma, profile.tenant_id);

    if (existing) {
      return this.prisma.child_milestone_progress.update({
        where: { id: existing.id, tenant_id: profile.tenant_id },
        data: {
          status: data.status,
          observed_date: observedDate,
          notes: data.notes,
          assessed_by: staffId,
        },
      });
    }

    return this.prisma.child_milestone_progress.create({
      data: {
        tenant_id: profile.tenant_id,
        assessed_by: staffId,
        student_id: data.student_id,
        milestone_id: data.milestone_id,
        status: data.status,
        observed_date: observedDate,
        notes: data.notes,
      },
    });
  }
}
