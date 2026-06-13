import { Module } from '@nestjs/common';
import { LeaveService } from './leave.service';
import { LeaveRequestsService } from './leave-requests.service';
import { LeaveBalanceService } from './leave-balance.service';
import { LeaveBalanceTxHelper } from './leave-balance-tx.helper';
import { LeaveSelfStaffHelper } from './leave-self-staff.helper';
import { LeaveController } from './leave.controller';
import { PrismaModule } from '../../prisma/prisma.module';

@Module({
  imports: [PrismaModule],
  controllers: [LeaveController],
  providers: [
    LeaveService,
    LeaveRequestsService,
    LeaveBalanceService,
    LeaveBalanceTxHelper,
    LeaveSelfStaffHelper,
  ],
  exports: [LeaveService],
})
export class LeaveModule {}
