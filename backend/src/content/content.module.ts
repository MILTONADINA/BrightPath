import { Module } from '@nestjs/common';
import { ContentDocumentsController } from './content-documents.controller';
import { ContentDocumentsService } from './content-documents.service';
import { DocumentsManagerController } from './documents-manager.controller';
import { DocumentsManagerService } from './documents-manager.service';
import { DocumentsUploadController } from './documents-upload.controller';
import { DocumentsUploadService } from './documents-upload.service';
import { PrismaModule } from '../prisma/prisma.module';

/**
 * ContentModule — document-management endpoints (@Controller('documents')).
 * Houses the `documents` table CRUD: reads + metadata update
 * (DocumentsManager), multipart upload (DocumentsUpload), and soft-delete
 * (ContentDocuments). SupabaseService (storage) is injected via the global
 * SupabaseModule.
 */
@Module({
  imports: [PrismaModule],
  controllers: [
    ContentDocumentsController,
    DocumentsManagerController,
    DocumentsUploadController,
  ],
  providers: [
    ContentDocumentsService,
    DocumentsManagerService,
    DocumentsUploadService,
  ],
})
export class ContentModule {}
