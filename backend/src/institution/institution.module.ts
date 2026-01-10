import { Module } from '@nestjs/common';
import { InstitutionController } from './institution.controller';
import { PrePrimaryService } from './services/pre-primary.service';
import { PrimaryService } from './services/primary.service';
import { JssService } from './services/jss.service';
import { SecondaryService } from './services/secondary.service';
import { PrismaModule } from '../prisma/prisma.module';

@Module({
  imports: [PrismaModule],
  controllers: [InstitutionController],
  providers: [PrePrimaryService, PrimaryService, JssService, SecondaryService],
  exports: [PrePrimaryService, PrimaryService, JssService, SecondaryService],
})
export class InstitutionModule {}
