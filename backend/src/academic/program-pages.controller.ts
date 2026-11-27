import { Controller, Get, Query, Req, UseGuards } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
  ApiForbiddenResponse,
} from '@nestjs/swagger';
import { Request } from 'express';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { ProgramPagesQueryDto } from './dto/program-pages-query.dto';
import { ProgramPagesService } from './program-pages.service';
import { requireActorId } from '../common/require-actor-id';

@ApiTags('Academic')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('academic/program-pages')
@UseGuards(SupabaseGuard, RolesGuard)
export class ProgramPagesController {
  constructor(private readonly pages: ProgramPagesService) {}

  @Get()
  @Roles(
    UserRole.ADMIN,
    UserRole.PRINCIPAL,
    UserRole.TEACHER,
    UserRole.HOD,
    UserRole.STUDENT,
    UserRole.OWNER,
  )
  @ApiOperation({ summary: 'List a complete, numbered page of programs' })
  findPage(@Req() req: Request, @Query() query: ProgramPagesQueryDto) {
    return this.pages.findPage(requireActorId(req.user?.sub), query);
  }
}
