import { Module } from '@nestjs/common';
import { ContentDocumentsController } from './content-documents.controller';
import { ContentDocumentsService } from './content-documents.service';
import { DocumentsManagerController } from './documents-manager.controller';
import { DocumentsManagerService } from './documents-manager.service';
import { DocumentsUploadController } from './documents-upload.controller';
import { DocumentsUploadService } from './documents-upload.service';
import { PrismaModule } from '../prisma/prisma.module';
import { FilesModule } from '../files/files.module';

/**
 * ContentModule — document-management endpoints (@Controller('documents')).
 * Houses the `documents` table CRUD: reads + metadata update
 * (DocumentsManager), document create from the caller's usable canonical
 * upload by opaque file id (DocumentsUpload, INV-STORAGE-006), and soft-delete
 * (ContentDocuments). SupabaseService (storage) is injected via the global
 * SupabaseModule.
 */
@Module({
  // FilesModule: INV-STORAGE-006 document attach (FilesScanService) and the
  // guarded download capability (FilesStorageService).
  imports: [PrismaModule, FilesModule],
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
