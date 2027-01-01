import {
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiTags,
} from '@nestjs/swagger';
import type { Request } from 'express';
import { SupabaseGuard } from '../../auth/supabase.guard';
import { SchoolDutyFactorGuard } from '../../common/guards/school-duty-factor.guard';
import { ProjectResponseOnto } from '../../common/validation/response-projection';
import { DepartmentMeansService } from './department-means.service';
import {
  DepartmentMeanListQueryDto,
  DepartmentMeanPageDto,
  HeadedDepartmentListQueryDto,
  HeadedDepartmentPageDto,
} from './dto';
import { headActor } from './head-actor.helper';

/**
 * J066: mean per subject and class for the live head of a department, from
 * published grades only. The headship is asked of the store on every read.
 */
@ApiTags('HOD')
@ApiBearerAuth('supabase-jwt')
@Controller('hod/headed-departments')
@UseGuards(SupabaseGuard, SchoolDutyFactorGuard)
export class DepartmentMeansController {
  constructor(private readonly service: DepartmentMeansService) {}

  @Get()
  @ApiOperation({ summary: 'The departments the signed-in person heads now' })
  @ApiOkResponse({ type: HeadedDepartmentPageDto })
  @ProjectResponseOnto(HeadedDepartmentPageDto)
  list(@Query() query: HeadedDepartmentListQueryDto, @Req() req: Request) {
    return this.service.departments(headActor(req), query.limit, query.cursor);
  }

  @Get(':departmentId/mean-scores')
  @ApiOperation({
    summary: 'Published mean per subject and class, groups of five or more',
  })
  @ApiParam({ name: 'departmentId', format: 'uuid' })
  @ApiOkResponse({ type: DepartmentMeanPageDto })
  @ProjectResponseOnto(DepartmentMeanPageDto)
  means(
    @Param('departmentId', ParseUUIDPipe) departmentId: string,
    @Query() query: DepartmentMeanListQueryDto,
    @Req() req: Request,
  ) {
    return this.service.means(
      headActor(req),
      departmentId,
      query.limit,
      query.cursor,
    );
  }
}
