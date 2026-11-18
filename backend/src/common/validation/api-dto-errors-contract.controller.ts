import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { SupabaseGuard } from '../../auth/supabase.guard';
import { RolesGuard } from '../../auth/roles.guard';
import { Roles, UserRole } from '../../auth/roles.decorator';
import { SkipSubscription } from '../decorators/skip-subscription.decorator';
import { ApiDtoErrorsContractService } from './api-dto-errors-contract.service';
import {
  ApiDtoErrorsContractQueryDto,
  ApiDtoErrorsContractReportDto,
} from './api-dto-errors-contract.dto';
import { ProjectedResponse } from './response-projection';

/**
 * Feature 53 FR-001: read-only diagnostic of the D2 policy verdict for every
 * registered route. Admin-only, paginated (at most 100), no body, no write.
 */
@ApiTags('Health')
@ApiBearerAuth('supabase-jwt')
@SkipSubscription()
@Controller('health')
export class ApiDtoErrorsContractController {
  constructor(private readonly contract: ApiDtoErrorsContractService) {}

  @Get('api-contract')
  @ApiOperation({
    summary: 'Report which routes lack a request DTO or response schema',
  })
  @ProjectedResponse(ApiDtoErrorsContractReportDto)
  @UseGuards(SupabaseGuard, RolesGuard)
  @Roles(UserRole.ADMIN)
  report(
    @Query() query: ApiDtoErrorsContractQueryDto,
  ): ApiDtoErrorsContractReportDto {
    return this.contract.report(query);
  }
}
