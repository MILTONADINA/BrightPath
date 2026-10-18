import {
  Injectable,
  NotFoundException,
  ConflictException,
  BadRequestException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import type { ActorOrganizationScope } from '../../common/organization-scope.helper';
import { JoinClubDto, LeaveClubDto } from '../dto/institution.dto';
import {
  assertClubStudentOrganization,
  resolveJssActorContext,
  resolveOwnedStudentId,
} from './jss-clubs-fk-guard';
import { resolveTenantLocalDate } from '../../common/tenant-timezone.util';

/** Organization- and relationship-scoped club membership writes. */
@Injectable()
export class JssClubMembershipService {
  constructor(private readonly prisma: PrismaService) {}

  async joinClub(
    userId: string,
    data: JoinClubDto,
    suppliedScope?: ActorOrganizationScope,
  ) {
    const actor = await resolveJssActorContext(
      this.prisma,
      userId,
      suppliedScope,
      ['admin', 'teacher', 'student'],
    );

    const clubId = data.club_id;

    const club = await this.prisma.student_clubs.findFirst({
      where: { id: clubId, tenant_id: actor.tenantId },
      select: { id: true, organization_id: true, max_members: true },
    });
    if (!club) throw new NotFoundException('Club not found');

    const studentId = await resolveOwnedStudentId(
      this.prisma,
      userId,
      actor.tenantId,
      data.student_id,
    );
    await assertClubStudentOrganization(
      this.prisma,
      actor.tenantId,
      studentId,
      club.organization_id,
      actor.scope,
    );

    const existing = await this.prisma.club_memberships.findFirst({
      where: {
        club_id: clubId,
        student_id: studentId,
        tenant_id: actor.tenantId,
        is_active: { not: false },
      },
    });
    if (existing) throw new ConflictException('Already a member');

    const tenantId = actor.tenantId;
    // @db.Date: resolve the tenant-local day once before the transaction.
    const joinedDate = new Date(
      await resolveTenantLocalDate(this.prisma, tenantId),
    );

    // INV-CONC-001: lock, duplicate re-check, capacity count and insert share
    // one transaction; NULL academic_year_id does not give useful uniqueness.
    if (club.max_members == null) {
      return this.prisma.$transaction(async (tx) => {
        await tx.$executeRaw(
          Prisma.sql`SELECT pg_advisory_xact_lock(hashtext(${`club-join:${clubId}:${studentId}`}))`,
        );
        const dup = await tx.club_memberships.findFirst({
          where: {
            club_id: clubId,
            student_id: studentId,
            tenant_id: tenantId,
            is_active: { not: false },
          },
          select: { id: true },
        });
        if (dup) throw new ConflictException('Already a member');
        return tx.club_memberships.create({
          data: {
            tenant_id: tenantId,
            club_id: clubId,
            student_id: studentId,
            role: 'member',
            joined_date: joinedDate,
          },
        });
      });
    }
    const maxMembers = club.max_members;
    return this.prisma.$transaction(
      async (tx) => {
        await tx.$executeRaw(
          Prisma.sql`SELECT pg_advisory_xact_lock(hashtext(${`club-join:${clubId}:${studentId}`}))`,
        );
        const dup = await tx.club_memberships.findFirst({
          where: {
            club_id: clubId,
            student_id: studentId,
            tenant_id: tenantId,
            is_active: { not: false },
          },
          select: { id: true },
        });
        if (dup) throw new ConflictException('Already a member');
        const count = await tx.club_memberships.count({
          where: {
            club_id: clubId,
            tenant_id: tenantId,
            is_active: { not: false },
          },
        });
        if (count >= maxMembers) {
          throw new BadRequestException('club is full');
        }
        return tx.club_memberships.create({
          data: {
            tenant_id: tenantId,
            club_id: clubId,
            student_id: studentId,
            role: 'member',
            joined_date: joinedDate,
          },
        });
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
    );
  }

  async leaveClub(
    userId: string,
    data: LeaveClubDto,
    suppliedScope?: ActorOrganizationScope,
  ) {
    const actor = await resolveJssActorContext(
      this.prisma,
      userId,
      suppliedScope,
      ['admin', 'teacher', 'student'],
    );

    const clubId = data.club_id;

    const studentId = await resolveOwnedStudentId(
      this.prisma,
      userId,
      actor.tenantId,
      data.student_id,
    );

    const membership = await this.prisma.club_memberships.findFirst({
      where: {
        club_id: clubId,
        student_id: studentId,
        tenant_id: actor.tenantId,
        is_active: { not: false },
      },
      select: {
        id: true,
        student_clubs: { select: { organization_id: true } },
      },
    });
    if (!membership) throw new NotFoundException('Membership not found');
    await assertClubStudentOrganization(
      this.prisma,
      actor.tenantId,
      studentId,
      membership.student_clubs.organization_id,
      actor.scope,
    );

    const leftDate = new Date(
      await resolveTenantLocalDate(this.prisma, actor.tenantId),
    );
    return this.prisma.club_memberships.updateMany({
      where: { id: membership.id, tenant_id: actor.tenantId },
      data: { is_active: false, left_date: leftDate },
    });
  }
}
