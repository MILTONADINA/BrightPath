import {
  ConflictException,
  Injectable,
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { gradeStaffSchoolWhere } from './grades-read-authorization.helper';
import { GpaProjectionDto } from './dto/gpa-projection.dto';
import { appendGpaProjectionVersion } from './gpa-projection-write.helper';
import {
  assertGpaSourceUnchanged,
  freezeGpaGeneration,
  type GpaGeneration,
  type GpaRuleInForce,
} from './gpa-projection-source-mismatch.helper';
import { GpaRuleService } from './gpa-rule.service';

/**
 * FR-009 / US-90.5 / FR-010 / FR-027 (BP-BLUEPRINT-0583-001, BP-BLUEPRINT-0594-001).
 * A GPA projection is computed from one frozen set of course results under the rule in
 * force, content-addressed, and appended as the next version that supersedes the last
 * one. The cumulative_gpa cache is never read. A refusal writes nothing and names the
 * last valid projection that is retained; a source that changes during the generation is
 * a 409 GPA.PROJECTION.SOURCE_MISMATCH naming the original generation (FR-027).
 */
@Injectable()
export class GpaProjectionService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly rules: GpaRuleService,
  ) {}

  async publish(
    tenantId: string,
    userId: string,
    studentId: string,
    dto: GpaProjectionDto,
  ) {
    await this.assertStudentInScope(tenantId, userId, studentId);
    const replay = await this.findByIntent(tenantId, dto.intent_id);
    if (replay) return this.assertSameStudent(replay, studentId);

    let rule: GpaRuleInForce;
    try {
      rule = await this.rules.getCurrentRule(tenantId);
    } catch (error) {
      if (error instanceof UnprocessableEntityException) {
        return this.refuse(tenantId, studentId, error.getResponse());
      }
      throw error;
    }
    // FR-007 / FR-009 / FR-010: one frozen generation from the scale and rule in force.
    const frozen = await freezeGpaGeneration(
      this.prisma,
      tenantId,
      studentId,
      rule,
    );
    if ('refusal' in frozen) {
      return this.refuse(tenantId, studentId, frozen.refusal);
    }
    // FR-027: a source that changed since the freeze is a 409 naming this generation.
    await assertGpaSourceUnchanged(
      this.prisma,
      {
        tenantId,
        studentId,
        intentId: dto.intent_id,
        original: frozen.generation,
      },
      async () =>
        freezeGpaGeneration(
          this.prisma,
          tenantId,
          studentId,
          await this.rules.getCurrentRule(tenantId),
        ),
    );
    return this.append(
      tenantId,
      userId,
      studentId,
      dto.intent_id,
      frozen.generation,
    );
  }

  /** The latest projection of the student (404 when none). Never a cached GPA. */
  async current(tenantId: string, userId: string, studentId: string) {
    await this.assertStudentInScope(tenantId, userId, studentId);
    const row = await this.latest(tenantId, studentId);
    if (!row) throw new NotFoundException('No GPA projection for this student');
    return row;
  }

  private async append(
    tenantId: string,
    userId: string,
    studentId: string,
    intentId: string,
    next: GpaGeneration,
  ) {
    try {
      return await appendGpaProjectionVersion(this.prisma, this.audit, {
        tenantId,
        userId,
        studentId,
        intentId,
        ...next,
      });
    } catch (error) {
      if (!isUniqueViolation(error)) throw error;
      const raced = await this.findByIntent(tenantId, intentId);
      if (raced) return this.assertSameStudent(raced, studentId);
      throw new ConflictException(
        'A concurrent GPA projection publication won the version; retry against the new version',
      );
    }
  }

  /** Refusal writes nothing; the last valid projection is named so it is retained. */
  private async refuse(
    tenantId: string,
    studentId: string,
    body: unknown,
  ): Promise<never> {
    const retained = await this.latest(tenantId, studentId);
    throw new UnprocessableEntityException({
      ...(body as Record<string, unknown>),
      retained_projection_id: retained?.id ?? null,
    });
  }

  /** Staff read scope (ADR-006): a student outside the caller's schools is not found. */
  private async assertStudentInScope(
    tenantId: string,
    userId: string,
    studentId: string,
  ): Promise<void> {
    const scope = await gradeStaffSchoolWhere(this.prisma, tenantId, userId);
    const enrolled = await this.prisma.student_program_enrollments.findFirst({
      where: {
        tenant_id: tenantId,
        student_id: studentId,
        students: scope.students,
      },
      select: { id: true },
    });
    if (!enrolled) throw new NotFoundException('Student not found');
  }

  private latest(tenantId: string, studentId: string) {
    return this.prisma.gpa_projections.findFirst({
      where: { tenant_id: tenantId, student_id: studentId },
      orderBy: { version_no: 'desc' },
    });
  }

  private findByIntent(tenantId: string, intentId: string) {
    return this.prisma.gpa_projections.findFirst({
      where: { tenant_id: tenantId, intent_id: intentId },
    });
  }

  private assertSameStudent<T extends { student_id: string }>(
    row: T,
    studentId: string,
  ): T {
    if (row.student_id !== studentId) {
      throw new ConflictException(
        'This intent_id was already used for a different student',
      );
    }
    return row;
  }
}

function isUniqueViolation(error: unknown): boolean {
  return (
    error instanceof Prisma.PrismaClientKnownRequestError &&
    error.code === 'P2002'
  );
}
