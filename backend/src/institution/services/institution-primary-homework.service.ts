import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { LMS_ASSIGNMENT_PENDING_OMIT } from '../../assignments/assignment-pending-schema.helper';
import { CreatePrimaryHomeworkDto } from '../dto/create-primary-homework.dto';
import type { ActorOrganizationScope } from '../../common/organization-scope.helper';
import { resolveTenantInstant } from '../../common/tenant-timezone.util';
import {
  ownHomeworkWhere,
  ownSchoolWhere,
} from './institution-learner-scope.helper';

export interface HomeworkAssignmentView {
  id: string;
  tenant_id: string;
  class_id: string | null;
  subject_id: string | null;
  title: string;
  description: string | null;
  assigned_date: Date;
  due_date: Date | null;
  max_points: number | null;
  status: 'active' | 'closed';
  assigned_by: string;
  created_at: Date;
  updated_at: Date;
}

export interface ExamPrepModuleView {
  id: string;
  tenant_id: string;
  exam_type: string;
  subject_area: string;
  module_name: string;
  description?: string;
  resources?: unknown;
  practice_questions?: unknown;
  sequence_order?: number;
  is_active: boolean;
  created_at: Date | null;
}

type LmsRow = {
  id: string;
  tenant_id: string;
  class_id: string | null;
  subject_id: string | null;
  title: string;
  description: string | null;
  due_date: Date | null;
  max_score: unknown;
  created_by: string;
  created_at: Date;
  updated_at: Date;
};

/**
 * Primary-phase homework (backed by lms_assignments — there is no dedicated
 * homework table) and exam-prep modules (KCPE is the only exam-prep store in the
 * schema: kcpe_prep_modules; other exam types honestly return an empty list).
 * Tenant-scoped; a caller with no tenant gets an empty result.
 */
@Injectable()
export class InstitutionPrimaryHomeworkService {
  constructor(private readonly prisma: PrismaService) {}

  private async tenant(userId: string): Promise<string | null> {
    const u = await this.prisma.profiles.findUnique({
      where: { id: userId },
      select: { tenant_id: true },
    });
    return u?.tenant_id ?? null;
  }

  private static toHomework(
    row: LmsRow,
    asOfMs = Date.now(),
  ): HomeworkAssignmentView {
    const closed = row.due_date != null && row.due_date.getTime() < asOfMs;
    return {
      id: row.id,
      tenant_id: row.tenant_id,
      class_id: row.class_id,
      subject_id: row.subject_id,
      title: row.title,
      description: row.description,
      assigned_date: row.created_at,
      due_date: row.due_date,
      max_points: row.max_score == null ? null : Number(row.max_score),
      status: closed ? 'closed' : 'active',
      assigned_by: row.created_by,
      created_at: row.created_at,
      updated_at: row.updated_at,
    };
  }

  async listHomework(
    userId: string,
    classId?: string,
    status?: string,
    granted?: ActorOrganizationScope,
  ): Promise<HomeworkAssignmentView[]> {
    const tenantId = await this.tenant(userId);
    if (!tenantId) return [];
    if (status && status !== 'active' && status !== 'closed') return [];
    const asOf = new Date();
    const own = await ownHomeworkWhere(this.prisma, tenantId, userId, granted);
    const rows = await this.prisma.lms_assignments.findMany({
      // INV-TRUTH-004: status must qualify the final set before take:1000;
      // otherwise newer opposite-status homework can consume the whole page.
      where: {
        tenant_id: tenantId,
        ...own,
        ...(classId ? { class_id: classId } : {}),
        ...(status === 'closed'
          ? { due_date: { lt: asOf } }
          : status === 'active'
            ? { OR: [{ due_date: null }, { due_date: { gte: asOf } }] }
            : {}),
      },
      orderBy: { created_at: 'desc' },
      take: 1000,
      omit: LMS_ASSIGNMENT_PENDING_OMIT,
    });
    const mapped = (rows as LmsRow[]).map((r) =>
      InstitutionPrimaryHomeworkService.toHomework(r, asOf.getTime()),
    );
    return mapped;
  }

  async createHomework(
    userId: string,
    dto: CreatePrimaryHomeworkDto,
  ): Promise<HomeworkAssignmentView> {
    const tenantId = await this.tenant(userId);
    if (!tenantId) throw new NotFoundException('Tenant not found');
    // Cross-tenant FK guard: class_id/subject_id are client-supplied and the DB
    // role bypasses RLS, so confirm both belong to the caller's tenant first.
    const own = await ownSchoolWhere(this.prisma, tenantId, userId);
    const [cls, subj] = await Promise.all([
      this.prisma.classes.findFirst({
        where: { id: dto.class_id, tenant_id: tenantId, ...own },
        select: { organization_id: true },
      }),
      this.prisma.subjects.findFirst({
        where: { id: dto.subject_id, tenant_id: tenantId },
        select: { id: true },
      }),
    ]);
    if (!cls) throw new NotFoundException('Class not found');
    if (!subj) throw new NotFoundException('Subject not found');
    const row = await this.prisma.lms_assignments.create({
      data: {
        tenant_id: tenantId,
        class_id: dto.class_id,
        organization_id: cls.organization_id,
        subject_id: dto.subject_id,
        title: dto.title,
        description: dto.description ?? '',
        due_date: dto.due_date
          ? await resolveTenantInstant(this.prisma, tenantId, dto.due_date)
          : null,
        max_score: dto.max_points ?? null,
        created_by: userId,
      },
      omit: LMS_ASSIGNMENT_PENDING_OMIT,
    });
    return InstitutionPrimaryHomeworkService.toHomework(row);
  }

  async examPrep(
    userId: string,
    examType?: string,
  ): Promise<ExamPrepModuleView[]> {
    const tenantId = await this.tenant(userId);
    if (!tenantId) return [];
    // KCPE is the only exam-prep store in the schema (kcpe_prep_modules).
    if (examType && examType !== 'KCPE') return [];
    const rows = await this.prisma.kcpe_prep_modules.findMany({
      where: { tenant_id: tenantId },
      orderBy: [{ sequence_order: 'asc' }, { created_at: 'asc' }],
      take: 1000,
    });
    return rows.map((r) => ({
      id: r.id,
      tenant_id: r.tenant_id,
      exam_type: 'KCPE',
      subject_area: r.subject,
      module_name: r.topic,
      ...(r.subtopic ? { description: r.subtopic } : {}),
      ...(r.content != null ? { resources: r.content } : {}),
      ...(r.practice_questions != null
        ? { practice_questions: r.practice_questions }
        : {}),
      ...(r.sequence_order != null ? { sequence_order: r.sequence_order } : {}),
      is_active: r.is_active ?? true,
      created_at: r.created_at,
    }));
  }
}
