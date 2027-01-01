import { Module } from '@nestjs/common';
import { PrismaModule } from '../../prisma/prisma.module';
import { RegistrationRulesController } from './registration-rules.controller';
import { RegistrationRulesGuard } from './registration-rules.guard';
import { RegistrationRulesService } from './registration-rules.service';

@Module({
  imports: [PrismaModule],
  controllers: [RegistrationRulesController],
  providers: [RegistrationRulesGuard, RegistrationRulesService],
})
export class RegistrationRulesModule {}
