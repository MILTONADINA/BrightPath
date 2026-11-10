import { Body, Controller, Post, Req, UseGuards } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiBody,
  ApiForbiddenResponse,
  ApiOperation,
  ApiResponse,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { Request } from 'express';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { ApiSchoolScopeNotFound } from '../common/decorators/api-student-scope-responses.decorator';
import { requireActorId } from '../common/require-actor-id';
import { CreateMembershipBatchDto } from './dto/membership-batch.dto';
import { MembershipBatchResponseDto } from './dto/membership-batch-response.dto';
import { EnrollmentsMembershipBatchService } from './enrollments-membership-batch.service';

@ApiTags('Enrollments')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('enrollments')
@UseGuards(SupabaseGuard, RolesGuard)
export class EnrollmentsMembershipBatchController {
  constructor(private readonly service: EnrollmentsMembershipBatchService) {}

  @Post('membership-batch')
  @Roles(UserRole.ADMIN)
  @ApiOperation({
    summary:
      'Create up to 1,500 class memberships for existing learners, one outcome per item; restart by resending the same intent ids',
  })
  @ApiBody({ type: CreateMembershipBatchDto })
  @ApiResponse({
    status: 201,
    type: MembershipBatchResponseDto,
    description:
      'Batch processed. Each item is created, already_recorded (replayed intent), already_member, or refused with a typed reason',
  })
  @ApiResponse({
    status: 400,
    description:
      'An item failed validation or repeats an intent; nothing was written. Body lists errors by row index',
  })
  @ApiSchoolScopeNotFound('Caller school')
  create(@Body() dto: CreateMembershipBatchDto, @Req() req: Request) {
    return this.service.create(dto, requireActorId(req.user?.sub));
  }
}
