import { Controller, Get, Query, Req, UseGuards } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import type { AuthenticatedRequest } from '../../auth/authenticated-request.interface';
import { SupabaseGuard } from '../../auth/supabase.guard';
import { ReleaseOperationDisabled } from '../../common/decorators/release-operation-disabled.decorator';
import { ProjectedResponse } from '../../common/validation/response-projection';
import { PrismaService } from '../../prisma/prisma.service';
import { conductAuthorityActor } from './conduct-authority-actor.helper';
import {
  ConductAuthorityDeskDto,
  ConductAuthorityDeskQueryDto,
} from './conduct-authority-desk.dto';
import { ConductAuthorityDeskService } from './conduct-authority-desk.service';

/** Behind the same release fence as the ceremonies it serves. */
@ApiTags('Disciplinary')
@ApiBearerAuth('supabase-jwt')
@ApiResponse({ status: 401, description: 'Authenticated principal required' })
@ApiResponse({
  status: 403,
  description: 'No current school-named conduct approver mandate',
})
@ApiResponse({
  status: 404,
  description: 'Not available in this release, or resource not found',
})
@Controller('disciplinary/conduct/authority-desk')
@UseGuards(SupabaseGuard)
@ReleaseOperationDisabled('conduct.authority.catalogue_pending')
export class ConductAuthorityDeskController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly desk: ConductAuthorityDeskService,
  ) {}

  @Get()
  @ApiOperation({
    summary: "The named approver's read of one school's conduct authority",
  })
  @ProjectedResponse(ConductAuthorityDeskDto)
  async read(
    @Req() req: AuthenticatedRequest,
    @Query() query: ConductAuthorityDeskQueryDto,
  ) {
    return this.desk.read(await conductAuthorityActor(this.prisma, req), query);
  }
}
