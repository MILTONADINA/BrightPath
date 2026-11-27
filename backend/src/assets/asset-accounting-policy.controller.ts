import { Body, Controller, Post, Request, UseGuards } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiCreatedResponse,
  ApiHeader,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { AssetAccountingPolicyService } from './asset-accounting-policy.service';
import {
  AssetAccountingPolicyPublishResultDto,
  AssetAccountingPolicyVersionDto,
} from './dto/asset-accounting-policy-versions.dto';

type Req = { user: { sub: string } };

/**
 * FR-002: POST /assets/accounting-policy-versions. @Roles is a coarse
 * pre-filter; the authority is the leaf-scoped capability in the service. The
 * global IdempotencyInterceptor binds the Idempotency-Key header. Registered
 * before AssetsController.
 */
@ApiTags('Assets')
@ApiBearerAuth('supabase-jwt')
@Controller('assets')
@UseGuards(SupabaseGuard, RolesGuard)
export class AssetAccountingPolicyController {
  constructor(private readonly service: AssetAccountingPolicyService) {}

  @Post('accounting-policy-versions')
  @Roles(UserRole.ADMIN)
  @ApiOperation({
    summary:
      'Publish an immutable accounting-policy version (method, rate, life, rounding, currency) for one school',
  })
  @ApiHeader({ name: 'Idempotency-Key', required: true })
  @ApiCreatedResponse({ type: AssetAccountingPolicyPublishResultDto })
  @ApiResponse({ status: 400, description: 'Validation failure' })
  @ApiResponse({
    status: 403,
    description:
      'AUTH.ROLE.INSUFFICIENT (no grant source yet) or ASSET.SCOPE.LEAF_GRANT_REQUIRED',
  })
  @ApiResponse({ status: 404, description: 'School not found' })
  @ApiResponse({
    status: 409,
    description: 'ASSET.POLICY.OVERLAP or intent reuse',
  })
  publish(@Request() req: Req, @Body() dto: AssetAccountingPolicyVersionDto) {
    return this.service.publish(req.user.sub, dto);
  }
}
