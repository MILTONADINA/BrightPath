import { ForbiddenException, Injectable } from '@nestjs/common';
import { writeAuditWithFact } from '../audit/integrity/audit-legacy-with-fact.helper';
import { PrismaService } from '../prisma/prisma.service';
import type { OfferingActDto } from './dto/tertiary-offering-draft.dto';
import type { MappingPageQueryDto } from './dto/tertiary-offering-section-mapping.dto';
import { conflict, notFound } from './university-course-writer.helper';
import {
  offeringAct,
  type OfferingActor,
} from './university-offering-act.helper';
import {
  mappingViews,
  pageArgs,
  pageOf,
} from './university-offering-section-mapping-choices.helper';

/** Feature 89 FR-021.8: a mapping takes effect when a second person confirms. */
@Injectable()
export class UniversityOfferingMappingConfirmService {
  constructor(private readonly prisma: PrismaService) {}

  async pending(tenantId: string, org: string, query: MappingPageQueryDto) {
    const { limit, args } = pageArgs(query);
    const rows = await this.prisma.tertiary_offering_section_mappings.findMany({
      where: {
        tenant_id: tenantId,
        organization_id: org,
        ended_at: null,
        confirmed_at: null,
      },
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

  async confirm(actor: OfferingActor, id: string, dto: OfferingActDto) {
    const org = dto.organization_id;
    const where = { id, tenant_id: actor.tenantId, organization_id: org };
    await offeringAct(
      this.prisma,
      actor,
      {
        name: 'mapping.confirm',
        duty: 'tertiary.course_offering.publish',
        organizationId: org,
        intentId: dto.intent_id,
        content: [id],
      },
      async (tx) => {
        const row = await tx.tertiary_offering_section_mappings.findFirst({
          where,
        });
        if (!row) throw notFound('Mapping');
        if (row.created_by === actor.userId)
          throw new ForbiddenException({
            code: 'MAPPING_CONFIRMER_IS_CREATOR',
            message: 'The person who made a mapping cannot confirm it',
          });
        const { count } =
          await tx.tertiary_offering_section_mappings.updateMany({
            where: { ...where, ended_at: null, confirmed_at: null },
            data: { confirmed_at: new Date(), confirmed_by: actor.userId },
          });
        if (count !== 1)
          throw conflict('MAPPING_NOT_PENDING', 'This mapping is not pending');
        await writeAuditWithFact(tx, {
          data: {
            tenant_id: actor.tenantId,
            user_id: actor.userId,
            school_id: org,
            action: 'tertiary.offering_section_mapping.confirmed',
            resource_type: 'tertiary_offering_section_mapping',
            resource_id: id,
            status: 'success',
          },
        });
        return id;
      },
    );
    const row = await this.prisma.tertiary_offering_section_mappings.findFirst({
      where,
    });
    if (!row) throw notFound('Mapping');
    const [view] = await mappingViews(this.prisma, actor.tenantId, org, [row]);
    return view;
  }
}
