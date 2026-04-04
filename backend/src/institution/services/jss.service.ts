import { Injectable, ForbiddenException, NotFoundException, ConflictException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import {
  CreateClubDto,
  UpdateClubDto,
  LeaveClubDto,
  JoinClubDto,
  CreatePracticalAssessmentDto,
  RecordPracticalScoreDto,
  CreateCareerActivityDto,
  RecordCareerInterestDto,
} from '../dto/institution.dto';

@Injectable()
export class JssService {
  constructor(private readonly prisma: PrismaService) {}

  // ----------------------------------------------------------------------
  // Practical Assessments
  // ----------------------------------------------------------------------

  async findAllAssessments(userId: string, subject?: string) {
    const profile = await this.prisma.profiles.findUnique({
      where: { id: userId },
    });
    if (!profile?.tenant_id) throw new ForbiddenException('Tenant not found');

    const where: Prisma.jss_practical_assessmentsWhereInput = {
      tenant_id: profile.tenant_id,
    };
    if (subject && subject !== 'All Subjects') {
      where.subject = subject;
    }

    return this.prisma.jss_practical_assessments.findMany({
      where,
      orderBy: { created_at: 'desc' },
      include: {
        jss_practical_scores: true,
      },
      take: 100,
    });
  }

  async createAssessment(userId: string, data: CreatePracticalAssessmentDto) {
    const profile = await this.prisma.profiles.findUnique({
      where: { id: userId },
    });
    if (!profile?.tenant_id) throw new ForbiddenException('Tenant not found');

    return this.prisma.jss_practical_assessments.create({
      data: {
        tenant_id: profile.tenant_id,
        assessment_name: data.name,
        subject: data.subject,
        description: data.description,
        max_score: data.max_score ?? 100,
        assessment_date: data.due_date ? new Date(data.due_date) : new Date(),
        created_by: userId,
      },
    });
  }

  async getScores(userId: string, assessmentId?: string, studentId?: string) {
    const profile = await this.prisma.profiles.findUnique({
      where: { id: userId },
    });
    if (!profile?.tenant_id) throw new ForbiddenException('Tenant not found');

    const where: Prisma.jss_practical_scoresWhereInput = {
      tenant_id: profile.tenant_id,
    };
    if (assessmentId) where.assessment_id = assessmentId;
    if (studentId) where.student_id = studentId;

    return this.prisma.jss_practical_scores.findMany({
      where,
      include: {
        jss_practical_assessments: true,
        students: { include: { profiles: true } },
        profiles: true,
      },
      take: 100,
    });
  }

  async recordScore(userId: string, data: RecordPracticalScoreDto) {
    const profile = await this.prisma.profiles.findUnique({
      where: { id: userId },
    });
    if (!profile?.tenant_id) throw new ForbiddenException('Tenant not found');

    return this.prisma.jss_practical_scores.upsert({
      where: {
        assessment_id_student_id: {
          assessment_id: data.assessment_id,
          student_id: data.student_id,
        },
      },
      update: {
        score: data.score,
        teacher_comments: data.feedback ?? null,
        graded_by: userId,
        graded_at: new Date(),
      },
      create: {
        tenant_id: profile.tenant_id,
        assessment_id: data.assessment_id,
        student_id: data.student_id,
        score: data.score,
        teacher_comments: data.feedback ?? null,
        graded_by: userId,
        graded_at: new Date(),
      },
    });
  }

  // ----------------------------------------------------------------------
  // Career Exploration
  // ----------------------------------------------------------------------

  async findAllCareerActivities(userId: string, _category?: string) {
    const profile = await this.prisma.profiles.findUnique({
      where: { id: userId },
    });
    if (!profile?.tenant_id) throw new ForbiddenException('Tenant not found');

    const where: Prisma.career_exploration_activitiesWhereInput = {
      tenant_id: profile.tenant_id,
    };

    return this.prisma.career_exploration_activities.findMany({
      where,
      take: 100,
    });
  }

  async createCareerActivity(userId: string, data: CreateCareerActivityDto) {
    const profile = await this.prisma.profiles.findUnique({
      where: { id: userId },
    });
    if (!profile?.tenant_id) throw new ForbiddenException('Tenant not found');

    return this.prisma.career_exploration_activities.create({
      data: {
        tenant_id: profile.tenant_id,
        title: data.name,
        activity_type: data.category ?? 'general',
        date: data.activity_date ? new Date(data.activity_date) : new Date(),
        description: data.description,
        created_by: userId,
      },
    });
  }

  // Stubbed - no async needed since no await
  getCareerInterests(_userId: string, _studentId?: string) {
    // Stubbed due to missing schema verification for 'student_career_interests'
    return [] as unknown[];
  }

  // Implemented with raw SQL for schema flexibility
  async recordCareerInterest(userId: string, data: RecordCareerInterestDto) {
    const profile = await this.prisma.profiles.findUnique({
      where: { id: userId },
    });
    if (!profile?.tenant_id) throw new ForbiddenException('Tenant not found');

    const studentId = data.student_id || userId;

    try {
      await this.prisma.$executeRaw`
        INSERT INTO student_career_interests (tenant_id, student_id, career_field, notes, created_at)
        VALUES (${profile.tenant_id}, ${studentId}, ${data.interest}, ${data.notes || null}, NOW())
        ON CONFLICT (student_id, career_field) DO UPDATE SET notes = ${data.notes || null}, updated_at = NOW()
      `;
      return { success: true };
    } catch {
      // Table may not exist - return gracefully
      return {
        success: false,
        message: 'Career interests table not available',
      };
    }
  }

  // ----------------------------------------------------------------------
  // Clubs
  // ----------------------------------------------------------------------

  async getClubs(userId: string, category?: string) {
    const profile = await this.prisma.profiles.findUnique({
      where: { id: userId },
    });
    if (!profile?.tenant_id) throw new ForbiddenException('Tenant not found');

    const where: Prisma.student_clubsWhereInput = {
      tenant_id: profile.tenant_id,
    };
    if (category && category !== 'All') {
      where.category = category;
    }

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

    // Check if membership exists
    const existing = await this.prisma.club_memberships.findFirst({
      where: {
        club_id: clubId,
        student_id: studentId,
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

    // Verify club belongs to tenant
    const club = await this.prisma.student_clubs.findFirst({
      where: { id: clubId, tenant_id: profile.tenant_id },
    });
    if (!club) throw new NotFoundException('Club not found');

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

    // Verify club belongs to tenant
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

  // Stubbed - no async needed since returns literal
  getSubjectPathways(_userId: string) {
    // Requires subject pathways model which seems missing.
    return [] as unknown[];
  }
}
