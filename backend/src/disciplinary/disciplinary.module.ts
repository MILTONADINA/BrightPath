import { Module } from '@nestjs/common';
import { DisciplinaryController } from './disciplinary.controller';
import { DisciplinaryService } from './disciplinary.service';
import { DisciplinaryIncidentsService } from './disciplinary-incidents.service';
import { DisciplinaryHearingsService } from './disciplinary-hearings.service';
import { PrismaModule } from '../prisma/prisma.module';

@Module({
  imports: [PrismaModule],
  controllers: [DisciplinaryController],
  providers: [DisciplinaryService, DisciplinaryIncidentsService, DisciplinaryHearingsService],
  exports: [DisciplinaryService],
})
export class DisciplinaryModule {}
