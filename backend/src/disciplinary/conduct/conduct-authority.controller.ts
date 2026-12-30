import {
  Body,
  Controller,
  Param,
  ParseUUIDPipe,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiParam,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import type { AuthenticatedRequest } from '../../auth/authenticated-request.interface';
import { SupabaseGuard } from '../../auth/supabase.guard';
import { ReleaseOperationDisabled } from '../../common/decorators/release-operation-disabled.decorator';
import { ProjectResponseOnto } from '../../common/validation/response-projection';
import { PrismaService } from '../../prisma/prisma.service';
import { conductAuthorityActor } from './conduct-authority-actor.helper';
import {
  ConductAuthorityCeremonyDto,
  ConductAuthorityReceiptDto,
  IssueConductPurposeDto,
  RenewConductPurposeDto,
} from './conduct-authority.dto';
import { ConductPurposeGrantService } from './conduct-purpose-grant.service';
import { CONDUCT_MUTATION_THROTTLE } from './conduct-throttle';

@ApiTags('Disciplinary')
@ApiBearerAuth('supabase-jwt')
@ApiResponse({ status: 401, description: 'Authenticated principal required' })
@ApiResponse({
  status: 403,
  description:
    'No exact current school-named approver mandate or self-directed ceremony',
})
@ApiResponse({
  status: 404,
  description: 'Not available in this release, or resource not found',
})
@ApiResponse({
  status: 409,
  description: 'Stale version or intent reused with different content',
})
@Controller('disciplinary/conduct')
@UseGuards(SupabaseGuard)
@Throttle(CONDUCT_MUTATION_THROTTLE)
@ReleaseOperationDisabled('conduct.authority.catalogue_pending')
@ProjectResponseOnto(ConductAuthorityReceiptDto)
export class ConductAuthorityController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly purposes: ConductPurposeGrantService,
  ) {}

  @Post('purpose-grants')
  @ApiOperation({
    summary:
      'Issue an immutable purpose grant under the school-named issuer mandate',
  })
  @ApiResponse({ status: 201, type: ConductAuthorityReceiptDto })
  async issuePurpose(
    @Req() req: AuthenticatedRequest,
    @Body() dto: IssueConductPurposeDto,
  ) {
    return this.purposes.issue(
      await conductAuthorityActor(this.prisma, req),
      dto,
    );
  }

  @Post('purpose-grants/:id/renewals')
  @ApiOperation({
    summary: 'Renew by creating a new independently authorized purpose grant',
  })
  @ApiParam({ name: 'id', format: 'uuid', type: 'string' })
  @ApiResponse({ status: 201, type: ConductAuthorityReceiptDto })
  async renewPurpose(
    @Req() req: AuthenticatedRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: RenewConductPurposeDto,
  ) {
    return this.purposes.renew(
      await conductAuthorityActor(this.prisma, req),
      id,
      dto,
    );
  }

  @Post('purpose-grants/:id/withdrawals')
  @ApiOperation({
    summary: 'Append an immediate withdrawal of exactly one purpose grant',
  })
  @ApiParam({ name: 'id', format: 'uuid', type: 'string' })
  @ApiResponse({ status: 201, type: ConductAuthorityReceiptDto })
  async withdrawPurpose(
    @Req() req: AuthenticatedRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ConductAuthorityCeremonyDto,
  ) {
    return this.purposes.withdraw(
      await conductAuthorityActor(this.prisma, req),
      id,
      dto,
    );
  }
}
