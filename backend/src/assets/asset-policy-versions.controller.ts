import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  Request,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { AssetPolicyVersionsService } from './asset-policy-versions.service';
import {
  AssetApprovalDeclarationDto,
  AssetPolicyListQueryDto,
  AssetPolicyVersionDto,
} from './dto/asset-policy-versions.dto';
import {
  AssetApprovalDeclarationListDto,
  AssetPolicyVersionListDto,
} from './dto/asset-policy-versions-response.dto';
import {
  AssetApprovalDeclarationResultDto,
  AssetPolicyVersionResultDto,
} from './dto/asset-stock-write-response.dto';

type Req = { user: { sub: string } };

/**
 * FR-002 and FR-013: immutable category policy versions and per-class approval
 * declarations. Registered before AssetsController, whose /assets/:id routes
 * would otherwise be tried first.
 */
@ApiTags('Assets')
@ApiBearerAuth('supabase-jwt')
@Controller('assets')
@UseGuards(SupabaseGuard, RolesGuard)
export class AssetPolicyVersionsController {
  constructor(private readonly service: AssetPolicyVersionsService) {}

  @Post('categories/:id/policy-versions')
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Publish an immutable category policy version' })
  @ApiParam({ name: 'id', type: 'string', format: 'uuid' })
  @ApiResponse({
    status: 409,
    description: 'ASSET.POLICY.OVERLAP or intent conflict',
  })
  @ApiResponse({ status: 403, description: 'ASSET.CLASS.NOT_ENABLED' })
  @ApiResponse({
    status: 201,
    type: AssetPolicyVersionResultDto,
    description: 'Created',
  })
  publishVersion(
    @Request() req: Req,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: AssetPolicyVersionDto,
  ) {
    return this.service.publishVersion(req.user.sub, id, dto);
  }

  @Get('categories/:id/policy-versions')
  @Roles(UserRole.ADMIN)
  @ApiOperation({
    summary: 'List a category policy versions (keyset, max 100)',
  })
  @ApiParam({ name: 'id', type: 'string', format: 'uuid' })
  @ApiOkResponse({ type: AssetPolicyVersionListDto })
  listVersions(
    @Request() req: Req,
    @Param('id', ParseUUIDPipe) id: string,
    @Query() query: AssetPolicyListQueryDto,
  ): Promise<AssetPolicyVersionListDto> {
    return this.service.listVersions(req.user.sub, id, query);
  }

  @Post('classes/:classCode/approval-declarations')
  @Roles(UserRole.ADMIN)
  @ApiOperation({
    summary:
      'Declare the approval workflow of one asset class (immutable version)',
  })
  @ApiParam({ name: 'classCode', type: 'string' })
  @ApiResponse({ status: 422, description: 'ASSET.APPROVAL.GENERIC_REUSE' })
  @ApiResponse({
    status: 201,
    type: AssetApprovalDeclarationResultDto,
    description: 'Created',
  })
  declareApproval(
    @Request() req: Req,
    @Param('classCode') classCode: string,
    @Body() dto: AssetApprovalDeclarationDto,
  ) {
    return this.service.declareApproval(req.user.sub, classCode, dto);
  }

  @Get('classes/:classCode/approval-declarations')
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'List declared approval workflows of one class' })
  @ApiParam({ name: 'classCode', type: 'string' })
  @ApiOkResponse({ type: AssetApprovalDeclarationListDto })
  listApprovals(
    @Request() req: Req,
    @Param('classCode') classCode: string,
    @Query() query: AssetPolicyListQueryDto,
  ): Promise<AssetApprovalDeclarationListDto> {
    return this.service.listApprovals(req.user.sub, classCode, query);
  }
}
