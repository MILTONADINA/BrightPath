import { Controller, Get, Post, Body, Param, UseGuards } from '@nestjs/common';
import { ParentsService } from './parents.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';

@Controller('parents')
@UseGuards(SupabaseGuard, RolesGuard)
export class ParentsController {
  constructor(private readonly parentsService: ParentsService) {}

  @Get(':parentId/children')
  @Roles(UserRole.PARENT, UserRole.ADMIN)
  async getChildren(@Param('parentId') parentId: string) {
    return this.parentsService.getParentChildren(parentId);
  }

  @Get(':parentId/linked-students')
  @Roles(UserRole.PARENT, UserRole.ADMIN)
  async getLinkedStudents(@Param('parentId') parentId: string) {
    return this.parentsService.getParentLinkedStudents(parentId);
  }

  @Get(':parentId/children/active')
  @Roles(UserRole.PARENT, UserRole.ADMIN)
  async getActiveChildren(@Param('parentId') parentId: string) {
    return this.parentsService.getParentChildrenActive(parentId);
  }

  @Get(':parentId/consents')
  @Roles(UserRole.PARENT, UserRole.ADMIN)
  async getConsents(@Param('parentId') parentId: string) {
    return this.parentsService.getParentalConsents(parentId);
  }

  @Post('consents/:consentId/respond')
  @Roles(UserRole.PARENT, UserRole.ADMIN)
  async respondToConsent(
    @Param('consentId') consentId: string,
    @Body() body: { response: 'approved' | 'denied' },
  ) {
    return this.parentsService.respondToConsent(consentId, body.response);
  }

  @Get(':parentId/consent-records')
  @Roles(UserRole.PARENT, UserRole.ADMIN)
  async getConsentRecords(@Param('parentId') parentId: string) {
    return this.parentsService.getConsentRecords(parentId);
  }

  @Post(':parentId/consents/grant')
  @Roles(UserRole.PARENT, UserRole.ADMIN)
  async grantConsent(
    @Param('parentId') parentId: string,
    @Body() body: { studentId: string; consentType: string; granted: boolean },
  ) {
    return this.parentsService.grantConsent(
      parentId,
      body.studentId,
      body.consentType,
      body.granted,
    );
  }
}

// Additional endpoints for students/users handled in their respective modules
// or added here if cross-cutting
