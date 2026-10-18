import {
  Controller,
  Patch,
  Body,
  Param,
  Req,
  UseGuards,
  ParseUUIDPipe,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiParam,
  ApiBearerAuth,
  ApiUnauthorizedResponse,
  ApiForbiddenResponse,
} from '@nestjs/swagger';
import { SecurityIncidentsWriteService } from './security-incidents-write.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { UpdateSecurityIncidentDto } from './dto/security-extras.dto';
import type { RoleScopedRequest } from '../auth/roles.guard';
import { requireActorId } from '../common/require-actor-id';

const sub = (req: RoleScopedRequest) => requireActorId(req.user?.sub);

/**
 * Write side for security incidents. Reads live on SecurityOnpremController
 * (@Get('incidents')); creation lives on the security-ops module. This adds the
 * partial-update route the portal's incident detail view calls.
 */
@ApiTags('Security')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('security')
@UseGuards(SupabaseGuard, RolesGuard)
export class SecurityIncidentsController {
  constructor(private readonly service: SecurityIncidentsWriteService) {}

  @Patch('incidents/:id')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.OWNER, UserRole.SECURITY)
  @ApiOperation({ summary: 'Update a security incident (partial)' })
  @ApiParam({ name: 'id', format: 'uuid' })
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateSecurityIncidentDto,
    @Req() req: RoleScopedRequest,
  ) {
    return this.service.update(sub(req), id, dto, req.organizationScope);
  }
}
