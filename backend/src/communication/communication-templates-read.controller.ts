import { Controller, Get, UseGuards, Request } from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiBearerAuth,
  ApiResponse,
} from '@nestjs/swagger';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { SkipRoles } from '../auth/skip-roles.decorator';
import {
  CommunicationTemplatesReadService,
  CommunicationTemplateResponse,
} from './communication-templates-read.service';

interface AuthenticatedRequest {
  user: { sub: string; tenant_id?: string };
}

@ApiTags('Communication')
@ApiBearerAuth('supabase-jwt')
@Controller('communication/templates')
@UseGuards(SupabaseGuard, RolesGuard)
@SkipRoles()
export class CommunicationTemplatesReadController {
  constructor(private readonly service: CommunicationTemplatesReadService) {}

  @Get()
  @ApiOperation({ summary: 'List communication templates for the caller' })
  @ApiResponse({ status: 200, description: 'Communication template list' })
  async list(
    @Request() req: AuthenticatedRequest,
  ): Promise<CommunicationTemplateResponse[]> {
    return this.service.list(req.user.sub);
  }
}
