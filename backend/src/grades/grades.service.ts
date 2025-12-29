import {
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateGradeDto } from './dto/create-grade.dto';
import { UpdateGradeDto } from './dto/update-grade.dto';
import { Prisma } from '@prisma/client';

@Injectable()
export class GradesService {
  constructor(private prisma: PrismaService) {}

  async create(createDto: CreateGradeDto, userId: string) {
    return this.prisma.grades.create({
      data: {
        tenant_id: createDto.tenant_id,
        student_id: createDto.student_id,
        subject_id: createDto.subject_id,
        assessment_id: createDto.assessment_id,
        class_id: createDto.class_id,
        term_id: createDto.term_id,
        marks_obtained: createDto.marks_obtained,
        max_marks: createDto.max_marks,
        letter_grade: createDto.letter_grade,
        points: createDto.points,
        remarks: createDto.remarks,
        entered_by: userId,
        entered_at: new Date(),
      },
    });
  }

  async createBulk(grades: CreateGradeDto[], userId: string) {
    const gradesWithMeta = grades.map((grade) => ({
      tenant_id: grade.tenant_id,
      student_id: grade.student_id,
      subject_id: grade.subject_id,
      assessment_id: grade.assessment_id,
      class_id: grade.class_id,
      term_id: grade.term_id,
      marks_obtained: grade.marks_obtained,
      max_marks: grade.max_marks,
      letter_grade: grade.letter_grade,
      points: grade.points,
      remarks: grade.remarks,
      entered_by: userId,
      entered_at: new Date(),
    }));

    return this.prisma.grades.createMany({
      data: gradesWithMeta,
    });
  }

  async findAll(
    tenantId: string,
    filters?: {
      studentId?: string;
      subjectId?: string;
      classId?: string;
      termId?: string;
    },
  ) {
    const where: Prisma.gradesWhereInput = { tenant_id: tenantId };

    if (filters?.studentId) where.student_id = filters.studentId;
    if (filters?.subjectId) where.subject_id = filters.subjectId;
    if (filters?.classId) where.class_id = filters.classId;
    if (filters?.termId) where.term_id = filters.termId;

    return this.prisma.grades.findMany({
      where,
      include: {
        students: {
          select: {
            id: true,
            admission_number: true,
            first_name: true,
            last_name: true,
          },
        },
        subjects: {
          select: {
            id: true,
            name: true,
            code: true,
          },
        },
      },
      orderBy: [{ entered_at: 'desc' }, { created_at: 'desc' }],
    });
  }

  async findByStudent(studentId: string, tenantId: string, termId?: string) {
    const where: Prisma.gradesWhereInput = {
      student_id: studentId,
      tenant_id: tenantId,
    };

    if (termId) {
      where.term_id = termId;
    }

    return this.prisma.grades.findMany({
      where,
      include: {
        subjects: true,
      },
      orderBy: [{ entered_at: 'desc' }],
    });
  }

  async calculateStudentAverage(
    studentId: string,
    subjectId: string,
    termId: string,
    tenantId: string,
  ) {
    const grades = await this.prisma.grades.findMany({
      where: {
        student_id: studentId,
        subject_id: subjectId,
        term_id: termId,
        tenant_id: tenantId,
      },
    });

    if (grades.length === 0) {
      return { average: 0, totalWeight: 0, letterGrade: 'N/A' };
    }

    let weightedSum = 0;
    let totalWeight = 0;

    grades.forEach((grade) => {
      const percentage =
        (Number(grade.marks_obtained) / Number(grade.max_marks)) * 100;
      const weight = 1; // Weight field doesn't exist in schema yet
      weightedSum += percentage * weight;
      totalWeight += weight;
    });

    const average = totalWeight > 0 ? weightedSum / totalWeight : 0;
    const letterGrade = this.calculateLetterGrade(average);

    return {
      average: Math.round(average * 100) / 100,
      totalWeight,
      letterGrade,
    };
  }

  async update(id: string, tenantId: string, updateDto: UpdateGradeDto) {
    const grade = await this.prisma.grades.findFirst({
      where: { id, tenant_id: tenantId },
    });

    if (!grade) {
      throw new NotFoundException(`Grade with ID ${id} not found`);
    }

    return this.prisma.grades.update({
      where: { id },
      data: {
        marks_obtained: updateDto.marks_obtained,
        max_marks: updateDto.max_marks,
        letter_grade: updateDto.letter_grade,
        points: updateDto.points,
        remarks: updateDto.remarks,
        updated_at: new Date(),
      },
    });
  }

  async publish(id: string, tenantId: string, userId: string) {
    const grade = await this.prisma.grades.findFirst({
      where: { id, tenant_id: tenantId },
    });

    if (!grade) {
      throw new NotFoundException(`Grade with ID ${id} not found`);
    }

    return this.prisma.grades.update({
      where: { id },
      data: {
        verified_by: userId,
        verified_at: new Date(),
        updated_at: new Date(),
      },
    });
  }

  async publishBulk(ids: string[], tenantId: string, userId: string) {
    return this.prisma.grades.updateMany({
      where: {
        id: { in: ids },
        tenant_id: tenantId,
      },
      data: {
        verified_by: userId,
        verified_at: new Date(),
        updated_at: new Date(),
      },
    });
  }

  async remove(id: string, tenantId: string) {
    const grade = await this.prisma.grades.findFirst({
      where: { id, tenant_id: tenantId },
    });

    if (!grade) {
      throw new NotFoundException(`Grade with ID ${id} not found`);
    }

    // Hard delete since schema doesn't have deleted_at
    return this.prisma.grades.delete({
      where: { id },
    });
  }

  private calculateLetterGrade(percentage: number): string {
    if (percentage >= 90) return 'A';
    if (percentage >= 80) return 'B';
    if (percentage >= 70) return 'C';
    if (percentage >= 60) return 'D';
    if (percentage >= 50) return 'E';
    return 'F';
  }
}
