/**
 * J071: the HTTP door of the plain commit (FR-007). Without it a role label
 * writes the same aggregate the validated submit guards. Admission is read
 * after the offering lock, in the writing transaction: the stored grant and
 * second factor, never the caller's own record, and a stored intent only for
 * the person who committed it.
 */
import { ConflictException, Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { beforeWrite } from '../common/errors/before-write.helper';
import { PrismaService } from '../prisma/prisma.service';
import type { CommitTertiaryRegistrationDto } from './dto/tertiary-registration-commit.dto';
import type { UniversityAuthorizationContext } from './university-authorization-context.helper';
import {
  UniversityTertiaryRegistrationService,
  type RegistrationCommitResult,
} from './university-registration-commit.service';
import {
  refuseOwnRegistration,
  UniversityRegistrationGrantGate,
} from './university-registration-grant.helper';

@Injectable()
export class UniversityRegistrationAdmittedCommitService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly commits: UniversityTertiaryRegistrationService,
    private readonly grants: UniversityRegistrationGrantGate,
  ) {}

  async commit(
    context: UniversityAuthorizationContext,
    dto: CommitTertiaryRegistrationDto,
  ): Promise<RegistrationCommitResult> {
    try {
      return await this.prisma.$transaction(
        async (tx) => {
          await beforeWrite(() => this.admit(tx, context, dto));
          return this.commits.commitInTransaction(tx, context, dto);
        },
        { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
      );
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        (error.code === 'P2034' || error.code === 'P2002')
      ) {
        throw new ConflictException({
          code: 'REGISTRATION_CHANGED_CONCURRENTLY',
          message: 'Registration changed concurrently; retry the request',
        });
      }
      throw error;
    }
  }

  private async admit(
    tx: Prisma.TransactionClient,
    context: UniversityAuthorizationContext,
    dto: CommitTertiaryRegistrationDto,
  ): Promise<void> {
    const prior = await tx.tertiary_registration_aggregates.findFirst({
      where: { tenant_id: context.tenantId, intent_id: dto.intent_id },
      select: { organization_id: true, created_by: true },
    });
    if (prior) {
      await this.grants.require(tx, context, prior.organization_id);
      if (prior.created_by !== context.userId) {
        throw new ConflictException({
          code: 'REGISTRATION_INTENT_REUSED',
          message: 'This registration intent belongs to another request',
        });
      }
      return;
    }
    const requested = [...dto.offering_ids].sort();
    await tx.$queryRaw`SELECT id FROM public.course_offerings WHERE tenant_id = ${context.tenantId}::uuid AND id = ANY(${requested}::uuid[]) ORDER BY id FOR UPDATE`;
    const offerings = await tx.course_offerings.findMany({
      where: { tenant_id: context.tenantId, id: { in: requested } },
      select: { organization_id: true },
      take: requested.length,
    });
    // An offering with no school, or none found, is the commit's own refusal.
    for (const school of new Set(offerings.map((o) => o.organization_id))) {
      if (school) await this.grants.require(tx, context, school);
    }
    await refuseOwnRegistration(tx, context, dto.student_id);
  }
}
