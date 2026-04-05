import {
  Injectable,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateAssessmentDto } from './dto/create-assessment.dto';
import { UpdateAssessmentDto } from './dto/update-assessment.dto';
import { Prisma } from '@prisma/client';

@Injectable()
export class AssessmentsService {
  constructor(private prisma: PrismaService) {}

  async create(createDto: CreateAssessmentDto, _userId: string) {
    return this.prisma.assessments.create({
      data: {
        tenant_id: createDto.tenant_id,
        name: createDto.name,
        description: createDto.description,
        type: createDto.type,
        subject_id: createDto.subject_id,
        class_section_id: createDto.class_section_id,
        term_id: createDto.term_id,
        max_marks: createDto.total_marks || 100,
        weight: createDto.weight,
        due_date: createDto.due_date ? new Date(createDto.due_date) : null,
        status: createDto.status || 'draft',
      },
      include: {
        classes: { select: { name: true } },
        subjects: { select: { name: true, code: true } },
        terms: { select: { name: true, is_current: true } },
      },
    });
  }

  async findAll(
    tenantId: string,
    filters?: {
      classId?: string;
      termId?: string;
      subjectId?: string;
      status?: string;
    },
  ) {
    const where: Prisma.assessmentsWhereInput = { tenant_id: tenantId };

    if (filters?.classId) where.class_section_id = filters.classId;
    if (filters?.termId) where.term_id = filters.termId;
    if (filters?.subjectId) where.subject_id = filters.subjectId;
    if (filters?.status) where.status = filters.status;

    return this.prisma.assessments.findMany({
      where,
      include: {
        classes: {
          select: {
            name: true,
          },
        },
        subjects: { select: { name: true, code: true } },
        terms: { select: { name: true, is_current: true } },
        _count: { select: { grades: true } },
      },
      orderBy: { due_date: 'desc' },
      take: 100,
    });
  }

  async findOne(id: string, tenantId: string) {
    const assessment = await this.prisma.assessments.findFirst({
      where: { id, tenant_id: tenantId },
      include: {
        classes: {
          select: {
            name: true,
            capacity: true,
          },
        },
        subjects: { select: { name: true, code: true } },
        terms: { select: { name: true, number: true, is_current: true } },
      },
    });

    if (!assessment) {
      throw new NotFoundException(`Assessment with ID ${id} not found`);
    }

    return assessment;
  }

  async getStatistics(assessmentId: string, tenantId: string) {
    const grades = await this.prisma.grades.findMany({
      where: { assessment_id: assessmentId, tenant_id: tenantId },
      select: { marks_obtained: true, max_marks: true },
      take: 500,
    });

    if (grades.length === 0) {
      return {
        count: 0,
        average: 0,
        failRate: 0,
        passRate: 0,
        highest: 0,
        lowest: 0,
      };
    }

    const marks = grades.map((g) => Number(g.marks_obtained));
    // Check max_marks consistency? access from grade or assessment.
    // Assuming max_marks is same for all, taken from first grade or assessment.
    // But simplified calculation:
    const total = marks.reduce((a, b) => a + b, 0);
    const average = total / grades.length;
    const max = Math.max(...marks);
    const min = Math.min(...marks);

    // Pass/Fail based on percentage >= 50?
    // Let's assume 50% for now.
    // Need per-grade percentage.
    const passed = grades.filter(
      (g) => (g.max_marks && g.max_marks > 0 ? Number(g.marks_obtained) / g.max_marks : 0) >= 0.5,
    ).length;
    const passRate = (passed / grades.length) * 100;

    return {
      count: grades.length,
      average: Math.round(average * 100) / 100,
      passRate: Math.round(passRate),
      failRate: 100 - Math.round(passRate),
      highest: max,
      lowest: min,
    };
  }

  async findGrades(assessmentId: string, tenantId: string) {
    return this.prisma.grades.findMany({
      where: {
        assessment_id: assessmentId,
        tenant_id: tenantId,
      },
      include: {
        students: {
          select: {
            admission_number: true,
            first_name: true,
            last_name: true,
          },
        },
      },
      orderBy: { created_at: 'asc' },
      take: 100,
    });
  }

  async update(id: string, tenantId: string, updateDto: UpdateAssessmentDto) {
    const assessment = await this.prisma.assessments.findFirst({
      where: { id, tenant_id: tenantId },
    });

    if (!assessment) {
      throw new NotFoundException(`Assessment with ID ${id} not found`);
    }

    // Check if assessment is locked
    if (assessment.status === 'released' || assessment.status === 'verified') {
      throw new BadRequestException(
        'Cannot update a released or verified assessment',
      );
    }

    return this.prisma.assessments.update({
      where: { id },
      data: {
        name: updateDto.name,
        description: updateDto.description,
        type: updateDto.type,
        subject_id: updateDto.subject_id,
        class_section_id: updateDto.class_section_id,
        max_marks: updateDto.total_marks,
        weight: updateDto.weight,
        due_date: updateDto.due_date ? new Date(updateDto.due_date) : undefined,
        status: updateDto.status,
        updated_at: new Date(),
      },
    });
  }

  async updateStatus(
    id: string,
    tenantId: string,
    status: string,
    _userId: string,
  ) {
    const assessment = await this.prisma.assessments.findFirst({
      where: { id, tenant_id: tenantId },
    });

    if (!assessment) {
      throw new NotFoundException(`Assessment with ID ${id} not found`);
    }

    const updateData: Prisma.assessmentsUpdateInput = {
      status,
      updated_at: new Date(),
    };

    // Add verification/release metadata (workflow_status is used for this)
    if (status === 'verified' || status === 'released') {
      updateData.workflow_status = status;
    }

    return this.prisma.assessments.update({
      where: { id },
      data: updateData,
    });
  }

  async delete(id: string, tenantId: string) {
    const assessment = await this.prisma.assessments.findFirst({
      where: { id, tenant_id: tenantId },
    });

    if (!assessment) {
      throw new NotFoundException(`Assessment with ID ${id} not found`);
    }

    // Check if assessment has grades
    const gradesCount = await this.prisma.grades.count({
      where: { assessment_id: id },
    });

    if (gradesCount > 0) {
      throw new BadRequestException(
        `Cannot delete assessment with ${gradesCount} grades. Delete grades first.`,
      );
    }

    return this.prisma.assessments.deleteMany({
      where: { id, tenant_id: tenantId },
    });
  }
}
