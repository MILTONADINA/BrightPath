import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Post,
  Request,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiCreatedResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { SkipRoles } from '../auth/skip-roles.decorator';
import { SkipSubscription } from '../common/decorators/skip-subscription.decorator';
import { RecordUserConsentsDto } from './dto/user-consent-history.dto';
import { UserConsentHistoryService } from './user-consent-history.service';

interface AuthenticatedRequest {
  user: { sub: string; tenant_id?: string };
  ip?: string;
}

@ApiTags('Consents')
@ApiBearerAuth('supabase-jwt')
@Controller('consents/history')
@UseGuards(SupabaseGuard, RolesGuard)
@SkipRoles()
@SkipSubscription()
export class UserConsentHistoryController {
  constructor(private readonly history: UserConsentHistoryService) {}

  @Get()
  @ApiOperation({ summary: "List the signed-in user's consent history" })
  @ApiOkResponse({ description: 'Newest-first append-only consent records.' })
  listOwn(@Request() request: AuthenticatedRequest) {
    return this.history.listOwn(request.user.sub);
  }

  @Post()
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Append consent decisions for the signed-in user' })
  @ApiCreatedResponse({ description: 'The appended consent records.' })
  recordOwn(
    @Request() request: AuthenticatedRequest,
    @Body() dto: RecordUserConsentsDto,
  ) {
    return this.history.recordOwn(
      request.user.sub,
      request.user.tenant_id ?? null,
      request.ip ?? null,
      dto.consents,
    );
  }
}
