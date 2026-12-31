import { Module } from '@nestjs/common';
import { PrismaModule } from '../../prisma/prisma.module';
import { HiringAdministratorGuard } from './hire-existing-member.authority';
import { HireExistingMemberController } from './hire-existing-member.controller';
import { HireExistingMemberService } from './hire-existing-member.service';

@Module({
  imports: [PrismaModule],
  controllers: [HireExistingMemberController],
  providers: [HiringAdministratorGuard, HireExistingMemberService],
})
export class StaffHireModule {}
