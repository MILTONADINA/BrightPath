import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { writeAuditWithFact } from '../audit/integrity/audit-legacy-with-fact.helper';
import { PrismaService } from '../prisma/prisma.service';
import type {
  CreateOfferingSectionMappingDto,
  EndOfferingSectionMappingDto,
  MappingPageQueryDto,
} from './dto/tertiary-offering-section-mapping.dto';
import {
  mappingViews,
  offeringsOfSchool,
  pageArgs,
  pageOf,
  sectionsOfSchool,
} from './university-offering-section-mapping-choices.helper';

export interface MappingActor {
  tenantId: string;
  userId: string;
}

type MappingPair = {
  tenant_id: string;
  organization_id: string;
  offering_id: string;
  class_section_id: string;
};

const alreadyMapped = () =>
  new ConflictException({
    code: 'OFFERING_SECTION_ALREADY_MAPPED',
    message: 'This offering is already mapped to this class section',
  });

const isUniqueViolation = (error: unknown) =>
  error instanceof Prisma.PrismaClientKnownRequestError &&
  error.code === 'P2002';

/**
 * Feature 89 FR-021: offering to class-section mappings. Prisma bypasses RLS,
 * so every read and write names the tenant and the school.
 */
@Injectable()
export class UniversityOfferingSectionMappingService {
  constructor(private readonly prisma: PrismaService) {}

  async list(tenantId: string, query: MappingPageQueryDto) {
    const org = query.organization_id;
    const { limit, args } = pageArgs(query);
    const rows = await this.prisma.tertiary_offering_section_mappings.findMany({
      where: { tenant_id: tenantId, organization_id: org, ended_at: null },
      ...args,
      take: limit + 1,
    });
    const views = await mappingViews(
      this.prisma,
      tenantId,
      org,
      rows.slice(0, limit),
    );
    return pageOf(rows, limit, () => views);
  }

  async create(actor: MappingActor, dto: CreateOfferingSectionMappingDto) {
    const org = dto.organization_id;
    const offering = await this.prisma.course_offerings.findFirst({
      where: {
        ...offeringsOfSchool(actor.tenantId, org),
        id: dto.offering_id,
      },
      select: { id: true },
    });
    const section = await this.prisma.class_sections.findFirst({
      where: {
        ...sectionsOfSchool(actor.tenantId, org),
        id: dto.class_section_id,
      },
      select: { id: true },
    });
    if (!offering || !section) throw new NotFoundException('Not found');
    const pair = {
      tenant_id: actor.tenantId,
      organization_id: org,
      offering_id: offering.id,
      class_section_id: section.id,
    };
    const replay = () => this.replayOf(pair, dto.intent_id);
    let row = await replay();
    if (!row) {
      try {
        row = await this.prisma.$transaction(async (tx) => {
          const held = await tx.tertiary_offering_section_mappings.findFirst({
            where: { ...pair, ended_at: null },
            select: { id: true },
          });
          if (held) throw alreadyMapped();
          const made = await tx.tertiary_offering_section_mappings.create({
            data: {
              ...pair,
              intent_id: dto.intent_id,
              created_by: actor.userId,
              ended_at: null,
            },
          });
          await this.audit(tx, actor, org, made.id, 'mapped');
          return made;
        });
      } catch (error) {
        if (!isUniqueViolation(error)) throw error;
        // Another request won: the same intent answers its row.
        row = await replay();
        if (!row) throw alreadyMapped();
      }
    }
    return this.view(actor.tenantId, org, row);
  }

  /** The row this intent already made; another pair under it is refused. */
  private async replayOf(pair: MappingPair, intentId: string) {
    const prior =
      await this.prisma.tertiary_offering_section_mappings.findFirst({
        where: { tenant_id: pair.tenant_id, intent_id: intentId },
      });
    if (!prior) return null;
    if (
      prior.organization_id !== pair.organization_id ||
      prior.offering_id !== pair.offering_id ||
      prior.class_section_id !== pair.class_section_id
    ) {
      throw new ConflictException({
        code: 'OFFERING_SECTION_MAPPING_INTENT_REUSED',
        message: 'This intent was already used for a different mapping',
      });
    }
    return prior;
  }

  async end(
    actor: MappingActor,
    id: string,
    dto: EndOfferingSectionMappingDto,
  ) {
    const org = dto.organization_id;
    const where = { id, tenant_id: actor.tenantId, organization_id: org };
    const row = await this.prisma.$transaction(async (tx) => {
      const { count } = await tx.tertiary_offering_section_mappings.updateMany({
        where: { ...where, ended_at: null },
        data: {
          ended_at: new Date(),
          ended_by: actor.userId,
          end_intent_id: dto.intent_id,
        },
      });
      if (count === 1) await this.audit(tx, actor, org, id, 'ended');
      return tx.tertiary_offering_section_mappings.findFirst({ where });
    });
    if (!row) throw new NotFoundException('Not found');
    return this.view(actor.tenantId, org, row);
  }

  private async view(
    tenantId: string,
    org: string,
    row: Parameters<typeof mappingViews>[3][number],
  ) {
    const [view] = await mappingViews(this.prisma, tenantId, org, [row]);
    return view;
  }

  private audit(
    tx: Prisma.TransactionClient,
    actor: MappingActor,
    org: string,
    id: string,
    act: 'mapped' | 'ended',
  ) {
    return writeAuditWithFact(tx, {
      data: {
        tenant_id: actor.tenantId,
        user_id: actor.userId,
        school_id: org,
        action: `tertiary.offering_section_mapping.${act}`,
        resource_type: 'tertiary_offering_section_mapping',
        resource_id: id,
        status: 'success',
      },
    });
  }
}
