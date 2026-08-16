import {
  Injectable,
  ForbiddenException,
  NotFoundException,
  ConflictException,
  BadRequestException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { JoinClubDto, LeaveClubDto } from '../dto/institution.dto';
import { resolveOwnedStudentId } from './jss-clubs-fk-guard';
import { resolveTenantLocalDate } from '../../common/tenant-timezone.util';

/**
 * Club-membership writes (join / leave). Split out of JssClubsService so each
 * file stays under the backend god-file line limit and so the horizontal-IDOR
 * guard for the STUDENT-callable routes lives next to the mutation it protects.
 *
 * Both POST routes (`/institution/junior-secondary/clubs/join` and `.../leave`)
 * are `@Roles(... STUDENT)` with no ParentChildGuard, and the DTO `student_id`
 * is client-supplied. `resolveOwnedStudentId` enforces that a parent/student-only
 * caller can only act on their own (or their child's) `students` row, closing the
 * cross-student write IDOR while leaving staff callers unrestricted.
 */
@Injectable()
export class JssClubMembershipService {
  constructor(private readonly prisma: PrismaService) {}

  async joinClub(userId: string, data: JoinClubDto) {
    const profile = await this.prisma.profiles.findUnique({
      where: { id: userId },
    });
    if (!profile?.tenant_id) throw new ForbiddenException('Tenant not found');

    const clubId = data.club_id;

    const club = await this.prisma.student_clubs.findFirst({
      where: { id: clubId, tenant_id: profile.tenant_id },
    });
    if (!club) throw new NotFoundException('Club not found');

    // Horizontal-IDOR guard: a STUDENT/PARENT may only enroll their own (or
    // their child's) student row, never a classmate's id.
    const studentId = await resolveOwnedStudentId(
      this.prisma,
      userId,
      profile.tenant_id,
      data.student_id,
    );

    const existing = await this.prisma.club_memberships.findFirst({
      where: {
        club_id: clubId,
        student_id: studentId,
        tenant_id: profile.tenant_id,
        is_active: { not: false },
      },
    });
    if (existing) throw new ConflictException('Already a member');

    const tenantId = profile.tenant_id;
    // @db.Date column: store the tenant-local calendar date at UTC-midnight, not
    // the raw UTC instant (which truncates to the UTC day = off-by-one east of UTC).
    const joinedDate = new Date(
      await resolveTenantLocalDate(this.prisma, tenantId),
    );

    // R86-05: enforce student_clubs.max_members atomically when configured. The
    // capacity recount and the create MUST share one $transaction, otherwise two
    // concurrent joins for the last slot both read count < max and both insert —
    // over-filling the club (the @@unique on (club_id, student_id, academic_year_id)
    // does NOT bound the total count). Serializable isolation forces one racing
    // tx to abort, so the in-tx recount is authoritative. Mirrors
    // boarding-allocations.allocateBed (R7-24). When max_members is null, no cap.
    if (club.max_members == null) {
      // No capacity cap, but the duplicate-guard still races: the @@unique on
      // (club_id, student_id, academic_year_id) is defeated because this create
      // never sets academic_year_id (NULLs are distinct in a unique index), so
      // two concurrent joins both pass the findFirst above and both insert.
      // Serialize on (club, student) with a tx-scoped advisory lock; the second
      // caller blocks, re-checks, and gets the ConflictException.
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

  async leaveClub(userId: string, data: LeaveClubDto) {
    const profile = await this.prisma.profiles.findUnique({
      where: { id: userId },
    });
    if (!profile?.tenant_id) throw new ForbiddenException('Tenant not found');

    const clubId = data.club_id;

    // Horizontal-IDOR guard: a STUDENT/PARENT may only remove their own (or
    // their child's) membership, never a classmate's id.
    const studentId = await resolveOwnedStudentId(
      this.prisma,
      userId,
      profile.tenant_id,
      data.student_id,
    );

    const membership = await this.prisma.club_memberships.findFirst({
      where: {
        club_id: clubId,
        student_id: studentId,
        tenant_id: profile.tenant_id,
        is_active: { not: false },
      },
    });
    if (!membership) throw new NotFoundException('Membership not found');

    const leftDate = new Date(
      await resolveTenantLocalDate(this.prisma, profile.tenant_id),
    );
    return this.prisma.club_memberships.updateMany({
      where: { id: membership.id, tenant_id: profile.tenant_id },
      data: { is_active: false, left_date: leftDate },
    });
  }
}
