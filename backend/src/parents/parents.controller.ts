import {
  Controller,
  Get,
  Post,
  Body,
  Param,
  UseGuards,
  Req,
  ParseUUIDPipe,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiBearerAuth } from '@nestjs/swagger';
import { Request } from 'express';
import { ParentsService } from './parents.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { RespondToConsentDto } from './dto/respond-to-consent.dto';
import { GrantConsentDto } from './dto/grant-consent.dto';

@ApiTags('Parents')
@ApiBearerAuth('supabase-jwt')
@Controller('parents')
@UseGuards(SupabaseGuard, RolesGuard)
export class ParentsController {
  constructor(private readonly parentsService: ParentsService) {}

  @ApiOperation({ summary: 'Get children for a parent' })
  @ApiResponse({ status: 200, description: 'Get children for a parent' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @Get(':parentId/children')
  @ApiOperation({ summary: 'Get children for a parent' })
  @Roles(UserRole.PARENT, UserRole.ADMIN)
  async getChildren(
    @Req() req: Request,
    @Param('parentId', ParseUUIDPipe) parentId: string,
  ) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.parentsService.getParentChildren(tenantId, parentId);
  }

  @Get(':parentId/linked-students')
  @ApiOperation({ summary: 'Get linked students for a parent' })
  @Roles(UserRole.PARENT, UserRole.ADMIN)
  async getLinkedStudents(
    @Req() req: Request,
    @Param('parentId', ParseUUIDPipe) parentId: string,
  ) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.parentsService.getParentLinkedStudents(tenantId, parentId);
  }

  @Get(':parentId/children/active')
  @ApiOperation({ summary: 'Get active children for a parent' })
  @Roles(UserRole.PARENT, UserRole.ADMIN)
  async getActiveChildren(
    @Req() req: Request,
    @Param('parentId', ParseUUIDPipe) parentId: string,
  ) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.parentsService.getParentChildrenActive(tenantId, parentId);
  }

  @Get(':parentId/consents')
  @ApiOperation({ summary: 'Get parental consents' })
  @Roles(UserRole.PARENT, UserRole.ADMIN)
  async getConsents(
    @Req() req: Request,
    @Param('parentId', ParseUUIDPipe) parentId: string,
  ) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.parentsService.getParentalConsents(tenantId, parentId);
  }

  @Post('consents/:consentId/respond')
  @ApiOperation({ summary: 'Respond to a consent request' })
  @Roles(UserRole.PARENT, UserRole.ADMIN)
  async respondToConsent(
    @Req() req: Request,
    @Param('consentId', ParseUUIDPipe) consentId: string,
    @Body() dto: RespondToConsentDto,
  ) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.parentsService.respondToConsent(tenantId, consentId, dto.response);
  }

  @Get(':parentId/consent-records')
  @ApiOperation({ summary: 'Get consent records for a parent' })
  @Roles(UserRole.PARENT, UserRole.ADMIN)
  async getConsentRecords(
    @Req() req: Request,
    @Param('parentId', ParseUUIDPipe) parentId: string,
  ) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.parentsService.getConsentRecords(tenantId, parentId);
  }

  @Post(':parentId/consents/grant')
  @ApiOperation({ summary: 'Grant consent for a child' })
  @Roles(UserRole.PARENT, UserRole.ADMIN)
  async grantConsent(
    @Req() req: Request,
    @Param('parentId', ParseUUIDPipe) parentId: string,
    @Body() dto: GrantConsentDto,
  ) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.parentsService.grantConsent(
      tenantId,
      parentId,
      dto.studentId,
      dto.consentType,
      dto.granted,
    );
  }
}

// Additional endpoints for students/users handled in their respective modules
// or added here if cross-cutting
