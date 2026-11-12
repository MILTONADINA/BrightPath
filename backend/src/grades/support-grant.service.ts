import {
  ConflictException,
  Injectable,
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { CreateSupportGrantDto } from './dto/support-grant.dto';
import { assertStudentInActorSchool } from './transcript-student-scope.helper';

/**
 * FR-024 / US-90.12: issues and revokes minimum-purpose support grants. A grant is
 * for one learner, one grantee and one purpose, and it expires. Grant, idempotency
 * key and audit row commit together; revocation is one-way and audited in its own
 * transaction. The grant never widens into standing data.
 */
@Injectable()
export class SupportGrantService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  async grant(tenantId: string, userId: string, dto: CreateSupportGrantDto) {
    const expiresAt = new Date(dto.expires_at);
    if (expiresAt.getTime() <= Date.now()) {
      throw new UnprocessableEntityException({
        code: 'SUPPORT.GRANT.EXPIRED',
        message: 'a support grant must expire after the time it is issued',
      });
    }
    // ADR-006: a grant is issued only for a learner in the issuer's school.
    await assertStudentInActorSchool(
      this.prisma,
      tenantId,
      userId,
      dto.student_id,
    );
    const replay = await this.prisma.support_grants.findFirst({
      where: { tenant_id: tenantId, intent_id: dto.intent_id },
    });
    if (replay) return this.assertSameGrant(replay, dto, expiresAt);
    try {
      return await this.prisma.$transaction(async (tx) => {
        const student = await tx.students.findFirst({
          where: { id: dto.student_id, tenant_id: tenantId },
          select: { id: true },
        });
        if (!student) throw new NotFoundException('Student not found');
        const row = await tx.support_grants.create({
          data: {
            tenant_id: tenantId,
            student_id: dto.student_id,
            grantee_id: dto.grantee_id,
            purpose: dto.purpose,
            intent_id: dto.intent_id,
            expires_at: expiresAt,
            granted_by: userId,
          },
        });
        await this.audit.logAwait(
          {
            tenantId,
            userId,
            action: 'CREATE',
            resourceType: 'SupportGrant',
            resourceId: row.id,
            changes: {
              purpose: dto.purpose,
              expires_at: expiresAt.toISOString(),
            },
          },
          { tx },
        );
        return row;
      });
    } catch (error) {
      if (!isUniqueViolation(error)) throw error;
      const raced = await this.prisma.support_grants.findFirst({
        where: { tenant_id: tenantId, intent_id: dto.intent_id },
      });
      if (raced) return this.assertSameGrant(raced, dto, expiresAt);
      throw new ConflictException('A support grant conflict occurred');
    }
  }

  /** Revoke a grant once; a repeated revoke returns the revoked grant. */
  async revoke(grantId: string, tenantId: string, userId: string) {
    const current = await this.prisma.support_grants.findFirst({
      where: { id: grantId, tenant_id: tenantId },
    });
    if (!current) throw new NotFoundException('Support grant not found');
    // ADR-006: a sibling school's grant is the same 404 as a missing one.
    await assertStudentInActorSchool(
      this.prisma,
      tenantId,
      userId,
      current.student_id,
    ).catch(() => {
      throw new NotFoundException('Support grant not found');
    });
    if (current.revoked_at) return current;
    return this.prisma.$transaction(async (tx) => {
      const updated = await tx.support_grants.updateMany({
        where: { id: grantId, tenant_id: tenantId, revoked_at: null },
        data: { revoked_at: new Date() },
      });
      if (updated.count === 1) {
        await this.audit.logAwait(
          {
            tenantId,
            userId,
            action: 'UPDATE',
            resourceType: 'SupportGrant',
            resourceId: grantId,
            changes: { revoked: true },
          },
          { tx },
        );
      }
      return tx.support_grants.findFirstOrThrow({
        where: { id: grantId, tenant_id: tenantId },
      });
    });
  }

  private assertSameGrant<
    T extends {
      student_id: string;
      grantee_id: string;
      purpose: string;
      expires_at: Date;
    },
  >(existing: T, dto: CreateSupportGrantDto, expiresAt: Date): T {
    if (
      existing.student_id !== dto.student_id ||
      existing.grantee_id !== dto.grantee_id ||
      existing.purpose !== dto.purpose ||
      existing.expires_at.getTime() !== expiresAt.getTime()
    ) {
      throw new ConflictException(
        'This intent_id was already used for a different support grant',
      );
    }
    return existing;
  }
}

function isUniqueViolation(error: unknown): boolean {
  return (
    error instanceof Prisma.PrismaClientKnownRequestError &&
    error.code === 'P2002'
  );
}
