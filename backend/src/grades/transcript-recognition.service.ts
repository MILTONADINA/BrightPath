import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import {
  ApproveDisclosurePolicyDto,
  RecordAwardDecisionDto,
} from './dto/transcript-recognition.dto';
import { transcriptStudentSchoolWhere } from './transcript-student-scope.helper';

/**
 * FR-025 / US-90.13 (BP-BLUEPRINT-0591-001): records award decisions and issuer
 * disclosure policies append-only. Every write, its intent_id and its audit row commit
 * together. No default policy exists: an unconfigured issuer publishes nothing.
 * The read side (which fields a transcript may carry) is TranscriptRecognitionReadService.
 */
@Injectable()
export class TranscriptRecognitionService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  async recordAwardDecision(
    tenantId: string,
    userId: string,
    dto: RecordAwardDecisionDto,
  ) {
    const replay = await this.prisma.transcript_award_decisions.findFirst({
      where: { tenant_id: tenantId, intent_id: dto.intent_id },
    });
    if (replay) return assertSameDecision(replay, dto);
    // ADR-006: the learner must be in one of the caller's schools.
    const schoolWhere = await transcriptStudentSchoolWhere(
      this.prisma,
      tenantId,
      userId,
    );
    try {
      return await this.prisma.$transaction(async (tx) => {
        const student = await tx.students.findFirst({
          where: { id: dto.student_id, ...schoolWhere },
          select: { id: true },
        });
        if (!student) throw new NotFoundException('Student not found');
        if (dto.corrects_decision_id) {
          // FR-022: the corrected row must be the same learner's same award, in this tenant.
          const original = await tx.transcript_award_decisions.findFirst({
            where: {
              id: dto.corrects_decision_id,
              tenant_id: tenantId,
              student_id: dto.student_id,
              award_code: dto.award_code,
            },
            select: { id: true },
          });
          if (!original)
            throw new NotFoundException('Corrected award decision not found');
        }
        const row = await tx.transcript_award_decisions.create({
          data: {
            tenant_id: tenantId,
            student_id: dto.student_id,
            award_code: dto.award_code,
            status: dto.status,
            consent: dto.consent,
            intent_id: dto.intent_id,
            recorded_by: userId,
            corrects_decision_id: dto.corrects_decision_id ?? null,
          },
        });
        await this.audit.logAwait(
          {
            tenantId,
            userId,
            action: 'CREATE',
            resourceType: 'TranscriptAwardDecision',
            resourceId: row.id,
            changes: {
              award_code: dto.award_code,
              status: dto.status,
              consent: dto.consent,
              corrects_decision_id: dto.corrects_decision_id ?? null,
            },
          },
          { tx },
        );
        return row;
      });
    } catch (error) {
      if (!isUniqueViolation(error)) throw error;
      const raced = await this.prisma.transcript_award_decisions.findFirst({
        where: { tenant_id: tenantId, intent_id: dto.intent_id },
      });
      if (raced) return assertSameDecision(raced, dto);
      throw new ConflictException(
        'A concurrent award decision won this intent',
      );
    }
  }

  async approveDisclosurePolicy(
    tenantId: string,
    userId: string,
    dto: ApproveDisclosurePolicyDto,
  ) {
    const replay = await this.prisma.transcript_disclosure_policies.findFirst({
      where: { tenant_id: tenantId, intent_id: dto.intent_id },
    });
    if (replay) {
      if (replay.issuer_id !== dto.issuer_id) {
        throw new ConflictException(
          'This intent_id was already used for a different disclosure policy',
        );
      }
      return replay;
    }
    try {
      return await this.prisma.$transaction(async (tx) => {
        const latest = await tx.transcript_disclosure_policies.findFirst({
          where: { tenant_id: tenantId, issuer_id: dto.issuer_id },
          orderBy: { schema_version: 'desc' },
          select: { schema_version: true },
        });
        const row = await tx.transcript_disclosure_policies.create({
          data: {
            tenant_id: tenantId,
            issuer_id: dto.issuer_id,
            schema_version: (latest?.schema_version ?? 0) + 1,
            intent_id: dto.intent_id,
            disclosed_recognition_fields: [...dto.disclosed_recognition_fields],
            approved_by: userId,
          },
        });
        await this.audit.logAwait(
          {
            tenantId,
            userId,
            action: 'CREATE',
            resourceType: 'TranscriptDisclosurePolicy',
            resourceId: row.id,
            changes: {
              issuer_id: dto.issuer_id,
              schema_version: row.schema_version,
              disclosed_recognition_fields: [
                ...dto.disclosed_recognition_fields,
              ],
            },
          },
          { tx },
        );
        return row;
      });
    } catch (error) {
      if (!isUniqueViolation(error)) throw error;
      throw new ConflictException(
        'A concurrent approval won this disclosure policy version',
      );
    }
  }
}

function assertSameDecision<
  T extends {
    student_id: string;
    award_code: string;
    status: string;
    consent: string;
    corrects_decision_id?: string | null;
  },
>(existing: T, dto: RecordAwardDecisionDto): T {
  if (
    existing.student_id !== dto.student_id ||
    existing.award_code !== dto.award_code ||
    existing.status !== dto.status ||
    existing.consent !== dto.consent ||
    (existing.corrects_decision_id ?? null) !==
      (dto.corrects_decision_id ?? null)
  ) {
    throw new ConflictException(
      'This intent_id was already used for a different award decision',
    );
  }
  return existing;
}

function isUniqueViolation(error: unknown): boolean {
  return (
    error instanceof Prisma.PrismaClientKnownRequestError &&
    error.code === 'P2002'
  );
}
