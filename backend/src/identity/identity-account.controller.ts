import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiConflictResponse,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiResponse,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard, type RoleScopedRequest } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { SkipRoles } from '../auth/skip-roles.decorator';
import {
  IdentityAccountStatusTransitionDto,
  IdentityAuthorityTransitionDto,
  IdentityContextDto,
  IdentityContextListDto,
  IdentityContextListQueryDto,
  IdentityContextSelectDto,
  IdentityPrincipalBindingDto,
} from './dto/identity-account.dto';
import { IdentityAccountService } from './identity-account.service';

/**
 * Feature 21 account-level operations. Every handler answers the release gate
 * before any domain read (FR-005); FIRST_SCHOOL_PORTAL_V1 enables none of
 * these rows (spec "Release Status"). Bind, status and authority transition
 * stay server-denied while DECISION::BP-PRINCIPAL-BIND-001,
 * DECISION::BP-ACCOUNT-STATUS-001 and DECISION::BP-ACCOUNT-AGE-TRANSITION-001
 * are OPEN. Context selection is bound to the session behind the server flag
 * identity.context-selection (default OFF).
 */
@ApiTags('Identity')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@ApiNotFoundResponse({
  description: 'Operation disabled or not found (uniform)',
})
@Controller('identity')
@UseGuards(SupabaseGuard, RolesGuard)
export class IdentityAccountController {
  constructor(private readonly account: IdentityAccountService) {}

  @Post('principal-bindings')
  @HttpCode(HttpStatus.CREATED)
  @SkipRoles() // Self-scoped ceremony: the subject comes from the verified session only.
  @ApiOperation({
    summary: 'Bind the verified subject to one principal (US-21.1)',
  })
  @ApiResponse({
    status: 404,
    description: 'RELEASE.OPERATION.DISABLED: always refused; no success body',
  })
  bind(
    @Body() body: IdentityPrincipalBindingDto,
    @Req() req: RoleScopedRequest,
  ): never {
    return this.account.bind(req, body);
  }

  // US-21.4 contact-change routes live in identity-contact-change.controller.ts
  // (POST identity/contact-changes and its proof steps), behind the same gate.

  @Post('accounts/:id/status')
  @HttpCode(HttpStatus.OK)
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @ApiOperation({ summary: 'Apply one explicit account status edge (US-21.5)' })
  @ApiResponse({
    status: 404,
    description: 'RELEASE.OPERATION.DISABLED: always refused; no success body',
  })
  transitionStatus(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: IdentityAccountStatusTransitionDto,
    @Req() req: RoleScopedRequest,
  ): Promise<never> {
    return this.account.transitionStatus(req, id, body);
  }

  @Get('contexts')
  @SkipRoles() // Self-scoped: lists only the caller's own live contexts.
  @ApiOperation({
    summary: 'List server-authorized tenant/school contexts (US-21.6)',
  })
  @ApiOkResponse({ type: IdentityContextListDto })
  listContexts(
    @Req() req: RoleScopedRequest,
    @Query() query: IdentityContextListQueryDto,
  ) {
    return this.account.listContexts(req, query);
  }

  @Post('contexts/select')
  @HttpCode(HttpStatus.OK)
  @SkipRoles() // Self-scoped: selects only among the caller's own live contexts.
  @ApiOperation({
    summary: 'Select one live context after revalidation (US-21.6)',
  })
  @ApiOkResponse({ type: IdentityContextDto })
  @ApiConflictResponse({
    description: 'IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST',
  })
  selectContext(
    @Body() body: IdentityContextSelectDto,
    @Req() req: RoleScopedRequest,
  ) {
    return this.account.selectContext(req, body);
  }

  @Post('learners/:id/authority-transition')
  @HttpCode(HttpStatus.ACCEPTED)
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @ApiOperation({
    summary: 'Minor to adult authority at an effective time (US-21.7)',
  })
  @ApiResponse({
    status: 404,
    description: 'RELEASE.OPERATION.DISABLED: always refused; no success body',
  })
  authorityTransition(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: IdentityAuthorityTransitionDto,
    @Req() req: RoleScopedRequest,
  ): never {
    return this.account.authorityTransition(req, id, body);
  }
}
