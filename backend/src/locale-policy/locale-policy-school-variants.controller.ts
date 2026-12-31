import { Controller, Get, Query, Request } from '@nestjs/common';
import { ApiProperty } from '@nestjs/swagger';
import { Prisma } from '@prisma/client';
import { ProjectedResponse } from '../common/validation/response-projection';
import { PrismaService } from '../prisma/prisma.service';
import {
  DEFAULT_PAGE_SIZE,
  LocalePolicyListQueryDto,
  LocalePolicyPageMetaDto,
  toPage,
} from './dto/locale-policy-common.dto';
import { SCHEMA_VARIANT_KINDS } from './dto/locale-policy-variant-lifecycle.dto';
import { latestTaxonomyType } from './locale-policy-level-structure.helper';
import {
  assertSchoolInScope,
  localePolicyActor,
  localePolicyNotFound,
  type LocalePolicyRequest,
} from './locale-policy-request';
import { LocalePolicyNamedGrantOnly } from './locale-policy-named-grant.decorator';
import {
  LocalePolicyRead,
  LocalePolicySchoolRoutes,
} from './locale-policy-route.decorators';

class SchoolSchemaVariantDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ enum: SCHEMA_VARIANT_KINDS }) kind!: string;
  @ApiProperty() name!: string;
  @ApiProperty() code!: string;
  @ApiProperty() version!: string;
  @ApiProperty({ format: 'date-time' }) effective_from!: string;
}

class SchoolSchemaVariantPageDto {
  @ApiProperty({ type: [SchoolSchemaVariantDto] })
  data!: SchoolSchemaVariantDto[];
  @ApiProperty({ type: LocalePolicyPageMetaDto })
  meta!: LocalePolicyPageMetaDto;
  @ApiProperty({ enum: ['LIVE_KEYSET'] }) pagination!: 'LIVE_KEYSET';
  @ApiProperty({
    type: String,
    nullable: true,
    description: 'The type listed for; null when the school is not classified',
  })
  institution_type!: string | null;
}

type ChoicesPage = Omit<SchoolSchemaVariantPageDto, 'institution_type'>;

@Controller('academic/institution-schema-variants')
@LocalePolicySchoolRoutes()
@LocalePolicyNamedGrantOnly()
export class LocalePolicySchoolVariantsController {
  constructor(private readonly prisma: PrismaService) {}

  // Same named academic.level.read grant as the level setup list (not
  // the role-held level structure inForce handler). No control-plane access.
  @Get('in-force')
  @LocalePolicyRead(
    'LOCALE_LEVEL_STRUCTURE_READ',
    'List published schema choices for school setup (max 100)',
  )
  @ProjectedResponse(SchoolSchemaVariantPageDto)
  list(
    @Request() req: LocalePolicyRequest,
    @Query() query: LocalePolicyListQueryDto,
  ): Promise<SchoolSchemaVariantPageDto> {
    const { tenantId, scope } = localePolicyActor(req);
    const { organization_id, after, limit = DEFAULT_PAGE_SIZE } = query;
    assertSchoolInScope(scope, organization_id);
    return this.prisma.$transaction(
      async (tx) => {
        const school = await tx.schools.findFirst({
          where: {
            tenant_id: tenantId,
            organization_id,
            is_active: true,
            archived_at: null,
            organizations: {
              id: organization_id,
              tenant_id: tenantId,
              type: 'school',
              is_active: true,
              archived_at: null,
            },
          },
          select: { id: true },
        });
        if (!school) throw localePolicyNotFound();
        const type = await latestTaxonomyType(tx, tenantId, organization_id);
        // SV-9: an unclassified school is an answer, not a missing record.
        if (!type) {
          return {
            data: [],
            meta: { nextCursor: null, complete: true },
            pagination: 'LIVE_KEYSET' as const,
            institution_type: null,
          };
        }

        return {
          ...(await publishedChoices(tx, type, limit, after)),
          institution_type: type,
        };
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead },
    );
  }
}

export async function publishedChoices(
  tx: Pick<Prisma.TransactionClient, '$queryRaw'>,
  institutionType: string,
  requested = DEFAULT_PAGE_SIZE,
  after?: string,
): Promise<ChoicesPage> {
  const limit = Math.min(requested, 100);
  // Global reference tables. Apply the publication window BEFORE paging;
  // even a withdrawal or a change of audience supersedes the old version.
  type Row = Omit<SchoolSchemaVariantDto, 'effective_from'> & {
    effective_from: Date;
  };
  const rows = await tx.$queryRaw<Row[]>`
    SELECT v.id, v.kind, v.name, v.code, v.version, p.effective_from
    FROM public.institution_schema_variants v
    JOIN public.institution_schema_variant_publications p ON p.variant_id = v.id
    WHERE v.status = 'admitted' AND btrim(v.admitted_by_decision) <> ''
      AND v.kind IN (${Prisma.join([...SCHEMA_VARIANT_KINDS])})
      AND ${institutionType} = ANY(v.institution_types)
      AND p.effective_from <= CURRENT_TIMESTAMP
      AND NOT EXISTS (
        SELECT 1 FROM public.institution_schema_variant_publications successor
        WHERE successor.supersedes_variant_id = v.id
          AND successor.effective_from <= CURRENT_TIMESTAMP
      )
      ${after ? Prisma.sql`AND v.id > ${after}::uuid` : Prisma.empty}
    ORDER BY v.id ASC LIMIT ${limit + 1}`;
  const page = toPage(rows, limit);
  return {
    data: page.data.map((row) => ({
      ...row,
      effective_from: row.effective_from.toISOString(),
    })),
    meta: page.meta,
    pagination: 'LIVE_KEYSET',
  };
}
