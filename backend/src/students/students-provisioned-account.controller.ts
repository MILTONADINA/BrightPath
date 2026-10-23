import { Body, Controller, Post, Req, UseGuards } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiResponse,
  ApiTags,
  ApiUnauthorizedResponse,
  ApiForbiddenResponse,
} from '@nestjs/swagger';
import { Request } from 'express';
import { SupabaseGuard } from '../auth/supabase.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { RolesGuard } from '../auth/roles.guard';
import { CreateProvisionedStudentDto } from './dto/create-provisioned-student.dto';
import { StudentsProvisionedAccountService } from './students-provisioned-account.service';
import { requireActorId } from '../common/require-actor-id';

@ApiTags('Students')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('students')
@UseGuards(SupabaseGuard, RolesGuard)
export class StudentsProvisionedAccountController {
  constructor(private readonly service: StudentsProvisionedAccountService) {}

  @Post('provisioned-account')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @ApiOperation({
    summary:
      'Create an admitted student for a freshly provisioned Auth/profile identity',
  })
  @ApiResponse({ status: 201, description: 'Student atomically created' })
  create(@Body() dto: CreateProvisionedStudentDto, @Req() req: Request) {
    return this.service.create(dto, requireActorId(req.user?.sub));
  }
}
