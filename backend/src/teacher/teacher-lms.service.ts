import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { Prisma } from '@prisma/client';

@Injectable()
export class TeacherLmsService {
  constructor(private prisma: PrismaService) {}

  async getLMSStats(userId: string, tenantId: string) {
    const assignments = await this.prisma.lms_assignments.count({
      where: { created_by: userId, tenant_id: tenantId },
    });
    const pendingSubmissions = await this.prisma.assignment_submissions.count({
      where: {
        lms_assignments: { created_by: userId, tenant_id: tenantId },
        status: 'pending',
      },
    });
    return { assignments, pendingSubmissions, forumPosts: 0, materials: 0 };
  }

  async getTeacherAssignments(userId: string, tenantId: string) {
    return this.prisma.lms_assignments.findMany({
      where: { created_by: userId, tenant_id: tenantId },
      orderBy: { created_at: 'desc' },
      include: {
        classes: { select: { name: true } },
        subjects: { select: { name: true } },
      },
      take: 100,
    });
  }

  getTeacherMaterials(_userId: string): unknown[] {
    return [];
  }

  async getRecentAssignments(userId: string, tenantId: string, limit = 5) {
    return this.prisma.lms_assignments.findMany({
      where: { created_by: userId, tenant_id: tenantId },
      orderBy: { created_at: 'desc' },
      take: Math.min(100, Math.max(1, Math.trunc(limit) || 5)),
    });
  }

  async getRecentSubmissions(userId: string, tenantId: string, limit = 10) {
    return this.prisma.assignment_submissions.findMany({
      where: { lms_assignments: { created_by: userId, tenant_id: tenantId } },
      orderBy: { submitted_at: 'desc' },
      take: Math.min(100, Math.max(1, Math.trunc(limit) || 10)),
      include: {
        lms_assignments: { select: { title: true } },
        students: { include: { profiles: { select: { full_name: true } } } },
      },
    });
  }

  async getHomework(userId: string, tenantId: string, classId?: string) {
    const where: Prisma.lms_assignmentsWhereInput = {
      created_by: userId,
      tenant_id: tenantId,
    };
    if (classId) where.class_id = classId;
    return this.prisma.lms_assignments.findMany({
      where,
      orderBy: { created_at: 'desc' },
      take: 100,
    });
  }

  async createHomework(data: {
    title: string;
    description?: string;
    class_id: string;
    subject_id: string;
    due_date?: string;
    created_by: string;
    tenant_id: string;
  }) {
    return this.prisma.lms_assignments.create({
      data: {
        title: data.title,
        description: data.description ?? '',
        class_id: data.class_id,
        subject_id: data.subject_id,
        due_date: data.due_date ? new Date(data.due_date) : null,
        created_by: data.created_by,
        tenant_id: data.tenant_id,
      },
    });
  }
}
