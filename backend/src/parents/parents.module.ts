import { Module } from '@nestjs/common';
import { ParentsController } from './parents.controller';
import { ParentsConsentsController } from './parents-consents.controller';
import { ParentsProfileController } from './parents-profile.controller';
import { ParentsService } from './parents.service';
import { ParentsChildrenService } from './parents-children.service';
import { ParentsConsentsService } from './parents-consents.service';
import { ParentsProfileService } from './parents-profile.service';
import { PrismaService } from '../prisma/prisma.service';

@Module({
  controllers: [
    ParentsController,
    ParentsConsentsController,
    ParentsProfileController,
  ],
  providers: [
    ParentsService,
    ParentsChildrenService,
    ParentsConsentsService,
    ParentsProfileService,
    PrismaService,
  ],
  exports: [ParentsService],
})
export class ParentsModule {}
