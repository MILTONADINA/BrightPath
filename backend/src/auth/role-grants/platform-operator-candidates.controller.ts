import { Controller, Get, Query, Req, UseGuards } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiForbiddenResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { PlatformOperatorGrantGuard } from '../../platform/platform-operator-grant.guard';
import { PrismaService } from '../../prisma/prisma.service';
import { requestGrantPrincipalId } from '../../common/request-identity';
import { ProjectedResponse } from '../../common/validation/response-projection';
import type { AuthenticatedRequest } from '../authenticated-request.interface';
import { RequireMfaProof } from '../mfa-proof.decorator';
import { SupabaseGuard } from '../supabase.guard';
import {
  PlatformOperatorCandidatesQueryDto,
  PlatformOperatorCandidatesResponseDto,
} from './dto/platform-operator-candidates.dto';
import { listPlatformOperatorCandidates } from './platform-operator-candidates.helper';

/** Who a live platform operator can make a second operator (never a grant). */
@ApiTags('Access - Role grants')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Platform operator authority required' })
@Controller('access/role-grants/platform')
@UseGuards(SupabaseGuard, PlatformOperatorGrantGuard)
export class PlatformOperatorCandidatesController {
  constructor(private readonly prisma: PrismaService) {}

  @Get('candidates')
  @RequireMfaProof()
  @ApiOperation({ summary: 'Profiles eligible to become a second operator' })
  @ProjectedResponse(PlatformOperatorCandidatesResponseDto)
  candidates(
    @Req() req: AuthenticatedRequest,
    @Query() query: PlatformOperatorCandidatesQueryDto,
  ) {
    // Refuses a support session, which the grant guard does not look at.
    return listPlatformOperatorCandidates(
      this.prisma,
      requestGrantPrincipalId(req),
      query,
    );
  }
}
