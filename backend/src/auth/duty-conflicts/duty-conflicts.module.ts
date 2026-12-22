import { Module } from '@nestjs/common';
import {
  DUTY_RULE_AUTHORITY,
  RefusingDutyRuleAuthority,
} from './duty-rule-authority.port';
import { PlatformDutyRulesController } from './duty-rules-platform.controller';
import { SchoolDutyRulesController } from './duty-rules-school.controller';
import { SchoolDutyRuleStandingGuard } from './duty-rules-standing.guard';
import { DutyRulesService } from './duty-rules.service';

/**
 * Duty-conflict rule lifecycle (feature 82 FR-015..FR-018). The authority port
 * refuses everyone until the approver-grant and platform-operator bindings
 * replace it.
 */
@Module({
  controllers: [PlatformDutyRulesController, SchoolDutyRulesController],
  providers: [
    DutyRulesService,
    SchoolDutyRuleStandingGuard,
    { provide: DUTY_RULE_AUTHORITY, useClass: RefusingDutyRuleAuthority },
  ],
})
export class DutyConflictsModule {}
