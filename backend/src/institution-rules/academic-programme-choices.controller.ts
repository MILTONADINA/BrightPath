import { Controller, Get, Query, Req, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { AdmitsSchoolGrant } from '../auth/role-grants/school-grant-door.helper';
import { RolesGuard, type RoleScopedRequest } from '../auth/roles.guard';
import { SupabaseGuard } from '../auth/supabase.guard';
import { ProjectedResponse } from '../common/validation/response-projection';
import { PrismaService } from '../prisma/prisma.service';
import {
  assertActingProgrammeSchool,
  programmeActorOf,
} from './academic-programme-authority.helper';
import { listProgrammes } from './academic-programme-read.helper';
import {
  boundedLimit,
  idCursor,
  keysetPage,
} from './institution-rules-scope.helper';
import { departmentInSchool } from './academic-programme.helper';
import { ListAcademicProgrammeDto } from './dto/academic-programme.dto';
import {
  AcademicProgrammeDepartmentPageDto,
  AcademicProgrammePageDto,
} from './dto/academic-programme-response.dto';
import * as docs from './academic-programme.swagger';

/** STRUCT-PROG-007: what a drafter picks from, so no id is typed. */
@ApiTags('Academic programmes')
@ApiBearerAuth('supabase-jwt')
@Controller('university/programmes/draft-choices')
@UseGuards(SupabaseGuard, RolesGuard)
export class AcademicProgrammeChoicesController {
  constructor(private readonly prisma: PrismaService) {}

  private async scope(req: RoleScopedRequest, organizationId: string) {
    const { tenantId } = programmeActorOf(req);
    await assertActingProgrammeSchool(this.prisma, req, organizationId);
    return { tenantId, organizationId };
  }

  @AdmitsSchoolGrant('academic.programme.draft')
  @Get('departments')
  @ApiOperation({ summary: 'List the departments a programme can belong to' })
  @ProjectedResponse(AcademicProgrammeDepartmentPageDto, docs.PAGE)
  async departments(
    @Req() req: RoleScopedRequest,
    @Query() query: ListAcademicProgrammeDto,
  ) {
    const scope = await this.scope(req, query.organization_id);
    const limit = boundedLimit(query.limit);
    const after = idCursor(query.cursor);
    const rows = await this.prisma.academic_departments.findMany({
      where: {
        ...departmentInSchool(scope),
        ...(after ? { id: { gt: after } } : {}),
      },
      select: { id: true, name: true, code: true },
      orderBy: { id: 'asc' },
      take: limit + 1,
    });
    return {
      pagination: 'LIVE_KEYSET' as const,
      ...keysetPage(rows, limit, (row) => row.id),
    };
  }

  @AdmitsSchoolGrant('academic.programme.draft')
  @Get('programmes')
  @ApiOperation({ summary: 'List the programmes a new version can revise' })
  @ProjectedResponse(AcademicProgrammePageDto, docs.PAGE)
  async programmes(
    @Req() req: RoleScopedRequest,
    @Query() query: ListAcademicProgrammeDto,
  ) {
    const scope = await this.scope(req, query.organization_id);
    return listProgrammes(this.prisma, scope, query);
  }
}
