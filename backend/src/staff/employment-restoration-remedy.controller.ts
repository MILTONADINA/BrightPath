import {
  Body,
  Controller,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiResponse,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { SupabaseGuard } from '../auth/supabase.guard';
import { type RoleScopedRequest, RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { requireTenantId } from '../common/require-tenant-id';
import { requireActorId } from '../common/require-actor-id';
import { rolesForEmploymentCapability as rolesFor } from '../common/capabilities/employment.capabilities';
import { NO_STAFF_ORGANIZATION_SCOPE } from './staff-organization-scope.helper';
import { EmploymentRestorationRemedyService } from './employment-restoration-remedy.service';
import {
  EmploymentRestorationRemedyReconcileDto,
  EmploymentRestorationRemedyRecordDto,
} from './dto/employment-restoration-remedy.dto';

/**
 * feature-16 FR-014: reconcile each remedy of a restoration separately. Authority comes
 * from the deny-by-default capability table (employment.restore.apply); the service
 * re-checks tenant, school and the deciding-actor rule at effect time.
 */
@ApiTags('Staff')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({
  description: 'No employment.restore.apply grant, or the deciding actor',
})
@Controller('staff')
@UseGuards(SupabaseGuard, RolesGuard)
export class EmploymentRestorationRemedyController {
  constructor(private readonly remedies: EmploymentRestorationRemedyService) {}

  @Post('employment-restorations/:id/remedies/:remedyId/reconcile')
  @HttpCode(200)
  @Roles(...rolesFor('employment.restore.apply'))
  @ApiOperation({
    summary:
      'Reconcile one restoration remedy; an access remedy never recreates a revoked grant and a payroll remedy moves no pay',
  })
  @ApiOkResponse({ type: EmploymentRestorationRemedyRecordDto })
  @ApiResponse({ status: 400, description: 'Invalid input' })
  @ApiNotFoundResponse({
    description:
      'EMPLOYMENT.RECORD.NOT_FOUND: restoration or remedy not in scope',
  })
  @ApiResponse({
    status: 409,
    description:
      'EMPLOYMENT.INTENT.CONFLICT: remedy already reconciled or intent id reused',
  })
  reconcile(
    @Param('id', ParseUUIDPipe) id: string,
    @Param('remedyId', ParseUUIDPipe) remedyId: string,
    @Body() dto: EmploymentRestorationRemedyReconcileDto,
    @Req() req: RoleScopedRequest,
  ) {
    return this.remedies.reconcile(
      id,
      remedyId,
      requireTenantId(req.user?.tenant_id),
      req.organizationScope ?? NO_STAFF_ORGANIZATION_SCOPE,
      dto,
      requireActorId(req.user?.sub),
    );
  }
}
