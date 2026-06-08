import { Module } from '@nestjs/common';
import { ImmunizationsService } from './immunizations.service';
import { ImmunizationsController } from './immunizations.controller';
import { PrismaModule } from '../prisma/prisma.module';

@Module({
  imports: [PrismaModule],
  controllers: [ImmunizationsController],
  providers: [ImmunizationsService],
  exports: [ImmunizationsService],
})
export class ImmunizationsModule {}
