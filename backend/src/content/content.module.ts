import { Module } from '@nestjs/common';
import { ContentDocumentsController } from './content-documents.controller';
import { ContentDocumentsService } from './content-documents.service';
import { PrismaModule } from '../prisma/prisma.module';

/**
 * ContentModule — document-management endpoints (currently DELETE /documents/:id).
 * Houses the `documents` table CRUD that had no existing home module.
 */
@Module({
  imports: [PrismaModule],
  controllers: [ContentDocumentsController],
  providers: [ContentDocumentsService],
})
export class ContentModule {}
