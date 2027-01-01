/**
 * J073 FR-030: a learner reads their own course transcript; a holder of the
 * stored grant `transcript.issue` at the learner's school reads it and issues a
 * numbered copy that never changes afterwards.
 */
import { createHash, randomUUID } from 'node:crypto';
import {
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { beforeWrite } from '../common/errors/before-write.helper';
import { PrismaService } from '../prisma/prisma.service';
import { transcriptOf } from './tertiary-transcript-content.helper';
import type { UniversityAuthorizationContext } from './university-authorization-context.helper';
import {
  refuseOwnRegistration,
  UniversityRegistrationGrantGate,
} from './university-registration-grant.helper';

export const TRANSCRIPT_CAPABILITY = 'transcript.issue';

@Injectable()
export class TertiaryTranscriptService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly grants: UniversityRegistrationGrantGate,
  ) {}

  /** The learner record the caller's account is named on, and only that one. */
  async own(context: UniversityAuthorizationContext) {
    if (context.impersonated) {
      throw new ForbiddenException('A support session reads no transcript');
    }
    const student = await this.prisma.students.findFirst({
      where: { tenant_id: context.tenantId, profile_id: context.userId },
      select: { id: true, organization_id: true },
    });
    if (!student) throw new NotFoundException('Learner not found');
    return this.prisma.$transaction((tx) =>
      transcriptOf(tx, context.tenantId, student.organization_id, student.id),
    );
  }

  read(context: UniversityAuthorizationContext, studentId: string) {
    return this.prisma.$transaction(async (tx) => {
      const school = await this.schoolOf(tx, context.tenantId, studentId);
      await this.grants.require(tx, context, school, TRANSCRIPT_CAPABILITY);
      return transcriptOf(tx, context.tenantId, school, studentId);
    });
  }

  async readCopy(context: UniversityAuthorizationContext, copyId: string) {
    return this.prisma.$transaction(async (tx) => {
      const copy = await tx.tertiary_transcript_copies.findFirst({
        where: { id: copyId, tenant_id: context.tenantId },
      });
      if (!copy) throw new NotFoundException('Transcript copy not found');
      await this.grants.require(
        tx,
        context,
        copy.organization_id,
        TRANSCRIPT_CAPABILITY,
      );
      return copy;
    });
  }

  async issue(
    context: UniversityAuthorizationContext,
    studentId: string,
    intentId: string,
  ) {
    try {
      return await this.prisma.$transaction(
        async (tx) => {
          const planned = await beforeWrite(() =>
            this.plan(tx, context, studentId, intentId),
          );
          if (planned.prior) return planned.prior;
          const { data } = planned;
          const copy = await tx.tertiary_transcript_copies.create({ data });
          await tx.security_audit_log.create({
            data: {
              tenant_id: context.tenantId,
              user_id: context.userId,
              event_type: 'university.transcript_copy.issued',
              severity: 'info',
              description: 'Numbered course transcript copy issued',
              metadata: { copy_number: copy.copy_number },
            },
          });
          return copy;
        },
        { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
      );
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        (error.code === 'P2034' || error.code === 'P2002')
      ) {
        throw new ConflictException({
          code: 'TRANSCRIPT_COPY_CHANGED_CONCURRENTLY',
          message: 'Another copy was issued at the same time; retry',
        });
      }
      throw error;
    }
  }

  /** Lock, admission, intent and content: everything before the one write. */
  private async plan(
    tx: Prisma.TransactionClient,
    context: UniversityAuthorizationContext,
    studentId: string,
    intentId: string,
  ) {
    const { tenantId } = context;
    const school = await this.schoolOf(tx, tenantId, studentId);
    await tx.$queryRaw`SELECT id FROM public.students WHERE tenant_id = ${tenantId}::uuid AND id = ${studentId}::uuid FOR UPDATE`;
    await this.grants.require(tx, context, school, TRANSCRIPT_CAPABILITY);
    await refuseOwnRegistration(tx, context, studentId);
    const prior = await tx.tertiary_transcript_copies.findFirst({
      where: { tenant_id: tenantId, intent_id: intentId },
    });
    if (prior) {
      if (
        prior.issued_by !== context.userId ||
        prior.student_id !== studentId
      ) {
        throw new ConflictException({
          code: 'TRANSCRIPT_COPY_INTENT_REUSED',
          message: 'This intent belongs to another request',
        });
      }
      return { prior };
    }
    const content = await transcriptOf(tx, tenantId, school, studentId);
    if (content.lines.length === 0) {
      throw new UnprocessableEntityException({
        code: 'TRANSCRIPT_EMPTY',
        message: 'No published course grade in a published semester yet',
      });
    }
    const latest = await tx.tertiary_transcript_copies.findFirst({
      where: { tenant_id: tenantId, organization_id: school },
      orderBy: { copy_number: 'desc' },
      select: { copy_number: true },
    });
    return {
      data: {
        tenant_id: tenantId,
        organization_id: school,
        student_id: studentId,
        id: randomUUID(),
        copy_number: (latest?.copy_number ?? 0) + 1,
        content: content as unknown as Prisma.InputJsonValue,
        content_sha256: createHash('sha256')
          .update(JSON.stringify(content))
          .digest('hex'),
        issued_by: context.userId,
        intent_id: intentId,
      },
    };
  }

  private async schoolOf(
    tx: Prisma.TransactionClient,
    tenantId: string,
    studentId: string,
  ): Promise<string> {
    const student = await tx.students.findFirst({
      where: { id: studentId, tenant_id: tenantId },
      select: { organization_id: true },
    });
    if (!student) throw new NotFoundException('Learner not found');
    return student.organization_id;
  }
}
