import { Module } from '@nestjs/common';
import { FeatureFlagsModule } from '../feature-flags/feature-flags.module';
import { PrincipalService } from './principal.service';
import { PrincipalApprovalsService } from './principal-approvals.service';
import { PrincipalApprovalsListService } from './principal-approvals-list.service';
import { PrincipalGradeReleaseService } from './principal-grade-release.service';
import { PrincipalHodService } from './principal-hod.service';
import { PrincipalController } from './principal.controller';
import { PrincipalApprovalsListController } from './principal-approvals-list.controller';
import { PrincipalGradeReleaseController } from './principal-grade-release.controller';
import { PrincipalHodController } from './principal-hod.controller';

@Module({
  imports: [FeatureFlagsModule],
  providers: [
    PrincipalService,
    PrincipalApprovalsService,
    PrincipalApprovalsListService,
    PrincipalGradeReleaseService,
    PrincipalHodService,
  ],
  controllers: [
    PrincipalController,
    PrincipalApprovalsListController,
    PrincipalGradeReleaseController,
    PrincipalHodController,
  ],
  exports: [PrincipalService],
})
export class PrincipalModule {}
