import { startOfTenantLocalDay } from '../common/tenant-timezone.util';
import {
  ConflictException,
  ForbiddenException,
  Injectable,
  UnprocessableEntityException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { publishOffering } from '../academic/tertiary-registration.helper';
import { scopeCoversOrganization } from '../common/organization-scope.helper';
import type { UniversityAuthorizationContext } from './university-authorization-context.helper';
import type { PublishOfferingDto } from './dto/tertiary-offering-publication.dto';
import {
  TertiaryCapabilityGrants,
  requireTertiaryCapability,
} from './university-capability-grants';
import { offeringLoad } from './university-lecturer-assignment.helper';
import { writeOfferingPublication } from './university-offering-publication-write.helper';
import {
  OFFERING_PUBLISH_REFUSALS,
  assertSlotValid,
  lecturerFacts,
  versionCurrency,
} from './university-offering-publication.helper';
import { providerAdmitted } from './qualifications/governed-qualification-reads.helper';

export interface OfferingPublicationResult {
  status: 'published' | 'replayed';
  offering_id: string;
  organization_id: string;
  effective_capacity: number;
  lecturer_count: number;
}

/**
 * UniversityOfferingPublicationService — FR-016 / BP-BLUEPRINT-0510-001.
 * One Serializable transaction: intent replay, school scope, the
 * TERTIARY_OFFERING_CREATE capability, the pure publishOffering verdict over
 * current catalogue/programme/period versions, the admitted provider and each
 * lecturer's qualification, assignment and workload; then the publication, the
 * offering's effective capacity, the lecturer assignments and the audit row.
 * Every refusal writes nothing.
 */
@Injectable()
export class UniversityOfferingPublicationService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly grants: TertiaryCapabilityGrants,
  ) {}

  async publish(
    context: UniversityAuthorizationContext,
    dto: PublishOfferingDto,
  ): Promise<OfferingPublicationResult> {
    try {
      return await this.prisma.$transaction(
        (tx) => this.publishInTransaction(tx, context, dto),
        { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
      );
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        (error.code === 'P2034' || error.code === 'P2002')
      ) {
        throw new ConflictException({
          code: 'OFFERING_PUBLICATION_CHANGED_CONCURRENTLY',
          message: 'The offering changed concurrently; re-read and retry',
        });
      }
      throw error;
    }
  }

  private async publishInTransaction(
    tx: Prisma.TransactionClient,
    context: UniversityAuthorizationContext,
    dto: PublishOfferingDto,
  ): Promise<OfferingPublicationResult> {
    const tenantId = context.tenantId;
    const leaf = { tenant_id: tenantId, organization_id: dto.organization_id };
    assertSlotValid(dto);
    const prior = await tx.tertiary_offering_publications.findFirst({
      where: { tenant_id: tenantId, intent_id: dto.intent_id },
    });
    if (prior) {
      if (
        prior.offering_id !== dto.offering_id ||
        prior.organization_id !== dto.organization_id
      ) {
        throw new ConflictException({
          code: 'INTENT_ID_REUSED',
          message: 'intent_id was already used for a different publication',
        });
      }
      return this.resultOf(tx, prior, 'replayed');
    }
    if (
      !scopeCoversOrganization(context.organizationScope, dto.organization_id)
    ) {
      throw new ForbiddenException({
        code: 'OFFERING_PUBLISH_SCHOOL_SCOPE_REFUSED',
        message: 'Your role is not scoped to this school',
      });
    }
    await requireTertiaryCapability(
      this.grants,
      context,
      'TERTIARY_OFFERING_CREATE',
      dto.organization_id,
      'OFFERING_PUBLISH_AUTHORITY_REFUSED',
    );
    const school = await tx.organizations.findFirst({
      where: { id: dto.organization_id, tenant_id: tenantId },
      select: { id: true },
    });
    const loaded = school
      ? await offeringLoad(tx, leaf, dto.offering_id)
      : null;
    if (!loaded) {
      throw new UnprocessableEntityException({
        code: 'OFFERING_NOT_FOUND',
        message: 'The offering is not defined in this school',
      });
    }
    const existing = await tx.tertiary_offering_publications.findFirst({
      where: { tenant_id: tenantId, offering_id: dto.offering_id },
      select: { id: true },
    });
    if (existing) {
      throw new ConflictException({
        code: 'OFFERING_ALREADY_PUBLISHED',
        message: 'This offering already has a publication',
      });
    }

    const today = await startOfTenantLocalDay(tx, tenantId);
    const currency = await versionCurrency(tx, leaf, dto);
    const verdict = publishOffering({
      hasOfferingCreateAuthority: true,
      ...currency,
      providerAdmitted: await providerAdmitted(
        tx,
        leaf,
        dto.delivery_provider,
        today,
      ),
      lecturers: await lecturerFacts(tx, leaf, dto, loaded.load, today),
      capacity: {
        physical: dto.capacity.physical,
        instructional: dto.capacity.instructional,
        safety: dto.capacity.safety,
        override: dto.capacity.approved_override,
      },
    });
    if (verdict.status === 'refused') {
      throw OFFERING_PUBLISH_REFUSALS[verdict.reason]();
    }
    const row = await writeOfferingPublication(
      tx,
      context,
      dto,
      loaded.load,
      verdict.effectiveCapacity,
    );
    return this.resultOf(tx, row, 'published');
  }

  private async resultOf(
    tx: Prisma.TransactionClient,
    row: {
      id: string;
      tenant_id: string;
      offering_id: string;
      organization_id: string;
      effective_capacity: number;
    },
    status: 'published' | 'replayed',
  ): Promise<OfferingPublicationResult> {
    const lecturers = await tx.tertiary_lecturer_assignments.count({
      where: { tenant_id: row.tenant_id, publication_id: row.id },
    });
    return {
      status,
      offering_id: row.offering_id,
      organization_id: row.organization_id,
      effective_capacity: row.effective_capacity,
      lecturer_count: lecturers,
    };
  }
}
