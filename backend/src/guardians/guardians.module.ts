import { Module } from '@nestjs/common';
import { GuardiansService } from './guardians.service';
import { GuardiansLinksService } from './guardians-links.service';
import { GuardiansController } from './guardians.controller';
import { GuardiansLinksController } from './guardians-links.controller';
import { PrismaModule } from '../prisma/prisma.module';

@Module({
  imports: [PrismaModule],
  controllers: [GuardiansController, GuardiansLinksController],
  providers: [GuardiansService, GuardiansLinksService],
  exports: [GuardiansService],
})
export class GuardiansModule {}
