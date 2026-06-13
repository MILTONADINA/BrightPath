import {
  Injectable,
  ForbiddenException,
  NotFoundException,
  ConflictException,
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

@Injectable()
export class JssClubsService {
  constructor(private readonly prisma: PrismaService) {}

  async getClubs(userId: string, category?: string) {
    const profile = await this.prisma.profiles.findUnique({
      where: { id: userId },
    });
    if (!profile?.tenant_id) throw new ForbiddenException('Tenant not found');

    const where: Prisma.student_clubsWhereInput = {
      tenant_id: profile.tenant_id,
    };
    if (category && category !== 'All') where.category = category;

    return this.prisma.student_clubs.findMany({
      where,
      include: {
        staff: true,
        _count: { select: { club_memberships: true } },
      },
      orderBy: { name: 'asc' },
      take: 100,
    });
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
      include: {
        student_clubs: true,
        students: { include: { profiles: true } },
      },
      take: 100,
    });
  }

  async joinClub(userId: string, data: JoinClubDto) {
    const profile = await this.prisma.profiles.findUnique({
      where: { id: userId },
    });
    if (!profile?.tenant_id) throw new ForbiddenException('Tenant not found');

    const clubId = data.club_id;
    const studentId = data.student_id ?? userId;

    const club = await this.prisma.student_clubs.findFirst({
      where: { id: clubId, tenant_id: profile.tenant_id },
    });
    if (!club) throw new NotFoundException('Club not found');

    const student = await this.prisma.students.findFirst({
      where: { id: studentId, tenant_id: profile.tenant_id },
    });
    if (!student) throw new NotFoundException('Student not found');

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

  async createClub(userId: string, data: CreateClubDto) {
    const profile = await this.prisma.profiles.findUnique({
      where: { id: userId },
    });
    if (!profile?.tenant_id) throw new ForbiddenException('Tenant not found');
    // R18-02: client patron_id (→staff) must be in-tenant; getClubs joins staff:true.
    await assertPatronInTenant(this.prisma, profile.tenant_id, data.patron_id);
    return this.prisma.student_clubs.create({
      data: {
        tenant_id: profile.tenant_id,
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

  async leaveClub(userId: string, data: LeaveClubDto) {
    const profile = await this.prisma.profiles.findUnique({
      where: { id: userId },
    });
    if (!profile?.tenant_id) throw new ForbiddenException('Tenant not found');

    const studentId = data.student_id ?? userId;
    const clubId = data.club_id;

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

  getSubjectPathways(_userId: string) {
    return [] as unknown[];
  }
}
