import { Module } from '@nestjs/common';
import { LabController } from './lab.controller';
import { LabInventoryController } from './lab-inventory.controller';
import { LabService } from './lab.service';
import { LabChemicalsService } from './lab-chemicals.service';
import { PrismaModule } from '../prisma/prisma.module';

@Module({
  imports: [PrismaModule],
  controllers: [LabController, LabInventoryController],
  providers: [LabService, LabChemicalsService],
  exports: [LabService],
})
export class LabModule {}
