import {
  Controller,
  Get,
  Post,
  Body,
  Param,
  Query,
  Req,
  UseGuards,
  ParseEnumPipe,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiTags,
  ApiOperation,
  ApiParam,
} from '@nestjs/swagger';
import { SupabaseGuard } from '../../auth/supabase.guard';
import { SkipRoles } from '../../auth/skip-roles.decorator';
import type { AuthenticatedRequest } from '../../auth/authenticated-request.interface';
import { ReplayedThrough } from '../../common/interceptors/idempotency.interceptor';
import { ProjectedResponse } from '../../common/validation/response-projection';
import {
  RULE_FAMILIES,
  type RuleFamily,
  RuleQueryDto,
  RuleActDto,
  RuleVersionDto,
  RuleHistoryDto,
} from './registration-rules.dto';
import { RegistrationRulesGuard } from './registration-rules.guard';
import {
  RegistrationRulesService,
  ruleReplay,
} from './registration-rules.service';
const familyPipe = new ParseEnumPipe(RULE_FAMILIES);
@ApiTags('Tertiary registration rules')
@ApiBearerAuth('supabase-jwt')
@ApiParam({ name: 'family', enum: RULE_FAMILIES })
@Controller('tertiary/registration-rules/:family')
@UseGuards(SupabaseGuard, RegistrationRulesGuard)
export class RegistrationRulesController {
  constructor(private readonly rules: RegistrationRulesService) {}
  @Get()
  @SkipRoles()
  @ApiOperation({ summary: 'Review institution registration rule versions' })
  @ProjectedResponse(RuleHistoryDto)
  history(
    @Req() req: AuthenticatedRequest,
    @Param('family', familyPipe) family: RuleFamily,
    @Query() query: RuleQueryDto,
  ) {
    return this.rules.history(req, family, query);
  }
  @Post()
  @SkipRoles()
  @ApiOperation({
    summary: 'Draft or independently publish registration rules',
  })
  @ProjectedResponse(RuleVersionDto, { created: true })
  @ReplayedThrough(ruleReplay)
  record(
    @Req() req: AuthenticatedRequest,
    @Param('family', familyPipe) family: RuleFamily,
    @Body() body: RuleActDto,
  ) {
    return this.rules.record(req, family, body);
  }
}
