import {
  Body,
  Controller,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  Request,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiParam,
  ApiTags,
  ApiUnauthorizedResponse,
  ApiForbiddenResponse,
} from '@nestjs/swagger';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard, RoleScopedRequest } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { MiscHouseholdStudentsService } from './misc-household-students.service';
import { LinkHouseholdStudentDto } from './dto/misc-misc.dto';
import { requireActorId } from '../common/require-actor-id';

@ApiTags('Finance')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('finance/households')
@UseGuards(SupabaseGuard, RolesGuard)
export class MiscHouseholdStudentsController {
  constructor(private readonly service: MiscHouseholdStudentsService) {}

  @Post(':householdId/students')
  @HttpCode(HttpStatus.CREATED)
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.FINANCE, UserRole.BURSAR)
  @ApiOperation({ summary: 'Link a student to a fee household' })
  @ApiParam({ name: 'householdId', format: 'uuid' })
  linkStudent(
    @Param('householdId', ParseUUIDPipe) householdId: string,
    @Body() dto: LinkHouseholdStudentDto,
    @Request() req: RoleScopedRequest,
  ) {
    return this.service.linkStudent(
      requireActorId(req.user?.sub),
      householdId,
      dto.studentId,
      req.organizationScope,
    );
  }
}
