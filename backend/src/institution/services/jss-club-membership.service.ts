import {
  Injectable,
  ForbiddenException,
  NotFoundException,
  ConflictException,
} from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { JoinClubDto, LeaveClubDto } from '../dto/institution.dto';
import { resolveOwnedStudentId } from './jss-clubs-fk-guard';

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
      },
    });
    if (existing) throw new ConflictException('Already a member');

    return this.prisma.club_memberships.create({
      data: {
        tenant_id: profile.tenant_id,
        club_id: clubId,
        student_id: studentId,
        role: 'member',
        joined_date: new Date(),
      },
    });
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
      },
    });
    if (!membership) throw new NotFoundException('Membership not found');

    return this.prisma.club_memberships.deleteMany({
      where: { id: membership.id, tenant_id: profile.tenant_id },
    });
  }
}
