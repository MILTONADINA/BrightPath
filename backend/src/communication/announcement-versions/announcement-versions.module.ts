import { Module } from '@nestjs/common';
import { PrismaModule } from '../../prisma/prisma.module';
import { AnnouncementVersionsController } from './announcement-versions.controller';
import { AnnouncementVersionsService } from './announcement-versions.service';

/** Versioned announcements (FR-001 / US-15.5); register in AppModule. */
@Module({
  imports: [PrismaModule],
  controllers: [AnnouncementVersionsController],
  providers: [AnnouncementVersionsService],
  exports: [AnnouncementVersionsService],
})
export class AnnouncementVersionsModule {}
