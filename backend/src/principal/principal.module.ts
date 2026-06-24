import { Module } from '@nestjs/common';
import { PrincipalService } from './principal.service';
import { PrincipalApprovalsService } from './principal-approvals.service';
import { PrincipalHodService } from './principal-hod.service';
import { PrincipalController } from './principal.controller';
import { PrincipalHodController } from './principal-hod.controller';

@Module({
  providers: [PrincipalService, PrincipalApprovalsService, PrincipalHodService],
  controllers: [PrincipalController, PrincipalHodController],
  exports: [PrincipalService],
})
export class PrincipalModule {}
