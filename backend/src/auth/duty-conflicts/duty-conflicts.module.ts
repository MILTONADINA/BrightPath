import { Module } from '@nestjs/common';
import { ApproverGrantsModule } from '../../approver-grants/approver-grants.module';
import { PrismaModule } from '../../prisma/prisma.module';
import { NamedApproverDutyRuleAuthority } from './duty-rule-named-approver.authority';
import { DUTY_RULE_AUTHORITY } from './duty-rule-authority.port';
import { PlatformDutyRulesController } from './duty-rules-platform.controller';
import { SchoolDutyRulesController } from './duty-rules-school.controller';
import { SchoolDutyRuleStandingGuard } from './duty-rules-standing.guard';
import { DutyRulesService } from './duty-rules.service';

/**
 * Duty-conflict rule lifecycle (feature 82 FR-015..FR-018). The school approver
 * is bound to the approver-grants adapter; every other authority of the port
 * still refuses everyone.
 */
@Module({
  imports: [PrismaModule, ApproverGrantsModule],
  controllers: [PlatformDutyRulesController, SchoolDutyRulesController],
  providers: [
    DutyRulesService,
    SchoolDutyRuleStandingGuard,
    { provide: DUTY_RULE_AUTHORITY, useClass: NamedApproverDutyRuleAuthority },
  ],
})
export class DutyConflictsModule {}
