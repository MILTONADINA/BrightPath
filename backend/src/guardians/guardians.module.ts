import { Module } from '@nestjs/common';
import { GuardiansService } from './guardians.service';
import { GuardiansLinksService } from './guardians-links.service';
import { GuardiansController } from './guardians.controller';
import { GuardiansLinksController } from './guardians-links.controller';
import { PrismaModule } from '../prisma/prisma.module';
import { GuardianImportService } from './guardian-import.service';
import { GuardianImportController } from './guardian-import.controller';

@Module({
  imports: [PrismaModule],
  controllers: [
    GuardianImportController,
    GuardiansController,
    GuardiansLinksController,
  ],
  providers: [GuardiansService, GuardiansLinksService, GuardianImportService],
  exports: [GuardiansService],
})
export class GuardiansModule {}
