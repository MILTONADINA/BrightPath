import {
  Body,
  Controller,
  ForbiddenException,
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
import { ReplayedThrough } from '../../common/interceptors/idempotency.interceptor';
import { conductReplayView } from './conduct-assignment.replay';
import { ProjectResponseOnto } from '../../common/validation/response-projection';
import { PrismaService } from '../../prisma/prisma.service';
import { conductAuthorityActor } from './conduct-authority-actor.helper';
import {
  ConductAuthorityCeremonyDto,
  ConductAuthorityReceiptDto,
} from './conduct-authority.dto';
import { ConductPurposeGrantService } from './conduct-purpose-grant.service';
import { CONDUCT_MUTATION_THROTTLE } from './conduct-throttle';

/** Feature 60 FR-028: one person alone gives no access. */
function secondPersonRequired(): never {
  throw Object.assign(
    new ForbiddenException({
      code: 'CONDUCT.AUTHORITY.SECOND_PERSON_REQUIRED',
    }),
    { provenNoEffect: true as const },
  );
}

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
@ProjectResponseOnto(ConductAuthorityReceiptDto)
export class ConductAuthorityController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly purposes: ConductPurposeGrantService,
  ) {}

  @Post('purpose-grants')
  @ApiOperation({
    summary: 'Refused: a purpose grant is drafted and approved by two people',
  })
  @ApiResponse({ status: 403, description: 'A second person is required' })
  issuePurpose(): never {
    return secondPersonRequired();
  }

  @Post('purpose-grants/:id/renewals')
  @ApiOperation({
    summary: 'Refused: draft a new grant for a second person to approve',
  })
  @ApiParam({ name: 'id', format: 'uuid', type: 'string' })
  @ApiResponse({ status: 403, description: 'A second person is required' })
  renewPurpose(): never {
    return secondPersonRequired();
  }

  @Post('purpose-grants/:id/withdrawals')
  @ReplayedThrough(conductReplayView('conduct.purpose_grants'))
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
