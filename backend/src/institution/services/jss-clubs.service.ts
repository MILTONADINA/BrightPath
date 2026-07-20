import {
  Injectable,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import {
  CreateClubDto,
  UpdateClubDto,
  LeaveClubDto,
  JoinClubDto,
} from '../dto/institution.dto';
import { assertPatronInTenant } from './jss-clubs-fk-guard';
import { JssClubMembershipService } from './jss-club-membership.service';

@Injectable()
export class JssClubsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly membership: JssClubMembershipService,
  ) {}

  async getClubs(userId: string, category?: string) {
    const profile = await this.prisma.profiles.findUnique({
      where: { id: userId },
    });
    if (!profile?.tenant_id) throw new ForbiddenException('Tenant not found');

    const where: Prisma.student_clubsWhereInput = {
      tenant_id: profile.tenant_id,
    };
    if (category && category !== 'All') where.category = category;

    const clubs = await this.prisma.student_clubs.findMany({
      where,
      include: {
        // PII clamp (STUDENT-served): identity fields only, never salary/PII.
        // deleted_at is selected only to null-out a soft-deleted patron below.
        staff: {
          select: {
            id: true,
            staff_number: true,
            designation: true,
            deleted_at: true,
            profiles: { select: { full_name: true } },
          },
        },
        _count: { select: { club_memberships: true } },
      },
      orderBy: { name: 'asc' },
      take: 100,
    });
    // R70: a soft-deleted patron keeps pointing here (no cascade) — hide them.
    return clubs.map((c) => ({ ...c, staff: c.staff?.deleted_at ? null : c.staff }));
  }

  async getClubMemberships(
    userId: string,
    clubId?: string,
    studentId?: string,
  ) {
    const profile = await this.prisma.profiles.findUnique({
      where: { id: userId },
    });
    if (!profile?.tenant_id) throw new ForbiddenException('Tenant not found');

    const where: Prisma.club_membershipsWhereInput = {
      tenant_id: profile.tenant_id,
    };
    if (clubId) where.club_id = clubId;
    if (studentId) where.student_id = studentId;

    return this.prisma.club_memberships.findMany({
      where,
      // PII clamp: memberships are served to STUDENT/PARENT/TEACHER callers.
      // Never project the raw student row (national_id/date_of_birth/
      // guardian_*/nationality) or the full profile (email/phone/gender/
      // status/consents). Emit only the membership fields the portal
      // ClubMembership interface reads + the identity fields the UI renders.
      // Mirrors the safe projection in getClubs above.
      select: {
        id: true,
        tenant_id: true,
        club_id: true,
        student_id: true,
        role: true,
        joined_date: true,
        left_date: true,
        is_active: true,
        created_at: true,
        student_clubs: {
          select: { id: true, name: true, category: true },
        },
        students: {
          select: {
            id: true,
            first_name: true,
            last_name: true,
            admission_number: true,
            profiles: {
              select: { id: true, full_name: true, avatar_url: true },
            },
          },
        },
      },
      take: 100,
    });
  }

  joinClub(userId: string, data: JoinClubDto) {
    return this.membership.joinClub(userId, data);
  }

  async createClub(userId: string, data: CreateClubDto) {
    const profile = await this.prisma.profiles.findUnique({
      where: { id: userId },
    });
    if (!profile?.tenant_id) throw new ForbiddenException('Tenant not found');
    // R18-02: client patron_id (→staff) must be in-tenant; getClubs joins staff:true.
    await assertPatronInTenant(this.prisma, profile.tenant_id, data.patron_id);
    // R92 idempotency: dedup identically-named clubs in the same scope so a
    // double-submit / replay returns the prior row instead of a duplicate.
    const existing = await this.prisma.student_clubs.findFirst({
      where: {
        tenant_id: profile.tenant_id,
        organization_id: profile.organization_id ?? null,
        name: data.name,
      },
    });
    if (existing) return existing;
    return this.prisma.student_clubs.create({
      data: {
        tenant_id: profile.tenant_id,
        // Persist the scope the dedup keys on so a replay matches the prior row.
        organization_id: profile.organization_id ?? null,
        name: data.name,
        category: data.category ?? null,
        description: data.description ?? null,
        patron_id: data.patron_id ?? null,
        meeting_schedule: data.meeting_schedule ?? null,
        meeting_location: data.meeting_location ?? null,
        max_members: data.max_members ?? null,
        requirements: data.requirements ?? null,
      },
    });
  }

  async updateClub(userId: string, clubId: string, data: UpdateClubDto) {
    const profile = await this.prisma.profiles.findUnique({
      where: { id: userId },
    });
    if (!profile?.tenant_id) throw new ForbiddenException('Tenant not found');

    const club = await this.prisma.student_clubs.findFirst({
      where: { id: clubId, tenant_id: profile.tenant_id },
    });
    if (!club) throw new NotFoundException('Club not found');
    await assertPatronInTenant(this.prisma, profile.tenant_id, data.patron_id); // R18-02
    return this.prisma.student_clubs.update({
      where: { id: clubId },
      data: {
        name: data.name,
        category: data.category,
        description: data.description,
        patron_id: data.patron_id,
        meeting_schedule: data.meeting_schedule,
        meeting_location: data.meeting_location,
        max_members: data.max_members,
        requirements: data.requirements,
        is_active: data.is_active,
        updated_at: new Date(),
      },
    });
  }

  async deleteClub(userId: string, clubId: string) {
    const profile = await this.prisma.profiles.findUnique({
      where: { id: userId },
    });
    if (!profile?.tenant_id) throw new ForbiddenException('Tenant not found');

    const club = await this.prisma.student_clubs.findFirst({
      where: { id: clubId, tenant_id: profile.tenant_id },
    });
    if (!club) throw new NotFoundException('Club not found');

    return this.prisma.student_clubs.deleteMany({
      where: { id: clubId, tenant_id: profile.tenant_id },
    });
  }

  leaveClub(userId: string, data: LeaveClubDto) {
    return this.membership.leaveClub(userId, data);
  }

  getSubjectPathways(_userId: string) {
    return [] as unknown[];
  }
}
