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
import {
  offeringAct,
  type OfferingActor,
} from './university-offering-act.helper';

export type MappingActor = OfferingActor;

const alreadyMapped = () =>
  new ConflictException({
    code: 'OFFERING_SECTION_ALREADY_MAPPED',
    message: 'This offering is already mapped to this class section',
  });

const DUTY = 'academic.timetable.manage';

/**
 * Feature 89 FR-021: offering to class-section mappings. Prisma bypasses RLS,
 * so every read and write names the tenant and the school.
 */
@Injectable()
export class UniversityOfferingSectionMappingService {
  constructor(private readonly prisma: PrismaService) {}

  async list(tenantId: string, org: string, query: MappingPageQueryDto) {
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

  async create(
    actor: MappingActor,
    org: string,
    dto: CreateOfferingSectionMappingDto,
  ) {
    const id = await offeringAct(
      this.prisma,
      actor,
      {
        name: 'mapping.create',
        duty: DUTY,
        organizationId: org,
        intentId: dto.intent_id,
        content: [dto.offering_id, dto.class_section_id],
      },
      async (tx) => {
        const offering = await tx.course_offerings.findFirst({
          where: {
            ...offeringsOfSchool(actor.tenantId, org),
            id: dto.offering_id,
          },
          select: { id: true },
        });
        const section = await tx.class_sections.findFirst({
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
        return made.id;
      },
    );
    return this.read(actor.tenantId, org, id);
  }

  async end(
    actor: MappingActor,
    org: string,
    id: string,
    dto: EndOfferingSectionMappingDto,
  ) {
    const where = { id, tenant_id: actor.tenantId, organization_id: org };
    await offeringAct(
      this.prisma,
      actor,
      {
        name: 'mapping.end',
        duty: DUTY,
        organizationId: org,
        intentId: dto.intent_id,
        content: [id],
      },
      async (tx) => {
        const { count } =
          await tx.tertiary_offering_section_mappings.updateMany({
            where: { ...where, ended_at: null },
            data: {
              ended_at: new Date(),
              ended_by: actor.userId,
              end_intent_id: dto.intent_id,
            },
          });
        if (count === 1) await this.audit(tx, actor, org, id, 'ended');
        const row = await tx.tertiary_offering_section_mappings.findFirst({
          where,
          select: { id: true },
        });
        if (!row) throw new NotFoundException('Not found');
        return id;
      },
    );
    return this.read(actor.tenantId, org, id);
  }

  private async read(tenantId: string, org: string, id: string) {
    const row = await this.prisma.tertiary_offering_section_mappings.findFirst({
      where: { id, tenant_id: tenantId, organization_id: org },
    });
    if (!row) throw new NotFoundException('Not found');
    return this.view(tenantId, org, row);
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
