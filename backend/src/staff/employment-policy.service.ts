import {
  BadRequestException,
  ConflictException,
  Injectable,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import {
  type ActorOrganizationScope,
  assertScopeCoversOrganization,
} from '../common/organization-scope.helper';
import { CreateEmploymentPolicyDto } from './dto/employment-policy.dto';

/**
 * Publishes an append-only employment policy version (feature-16 FR-022). A
 * school authority must cover the school; the product never supplies values.
 */
@Injectable()
export class EmploymentPolicyService {
  constructor(private prisma: PrismaService) {}

  async publish(
    tenantId: string,
    scope: ActorOrganizationScope,
    dto: CreateEmploymentPolicyDto,
    actorUserId: string,
  ) {
    assertScopeCoversOrganization(
      scope,
      dto.organization_id,
      'the policy school',
    );
    const organization = await this.prisma.organizations.findFirst({
      where: { id: dto.organization_id, tenant_id: tenantId },
      select: { id: true },
    });
    if (!organization) {
      throw new BadRequestException('School not found');
    }

    try {
      return await this.prisma.$transaction(
        async (tx) => {
          const latest = await tx.employment_policy_versions.findFirst({
            where: {
              tenant_id: tenantId,
              organization_id: dto.organization_id,
              jurisdiction: dto.jurisdiction,
              policy_kind: dto.policy_kind,
            },
            orderBy: [{ version_no: 'desc' }],
            select: { version_no: true },
          });
          return tx.employment_policy_versions.create({
            data: {
              tenant_id: tenantId,
              organization_id: dto.organization_id,
              jurisdiction: dto.jurisdiction,
              policy_kind: dto.policy_kind,
              version_no: (latest?.version_no ?? 0) + 1,
              rules: dto.rules as Prisma.InputJsonObject,
              effective_from: new Date(`${dto.effective_from}T00:00:00.000Z`),
              created_by: actorUserId,
            },
          });
        },
        { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
      );
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        throw new ConflictException(
          'A concurrent policy publish took this version number; retry',
        );
      }
      throw error;
    }
  }
}
