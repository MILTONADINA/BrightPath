import { AssignmentFileUploadsController } from '../assignments/assignment-file-uploads.controller';
import { CourseMaterialsWriteController } from '../academic/course-materials-write.controller';
import { DocumentsUploadController } from '../content/documents-upload.controller';
import { LmsMaterialsCreateController } from '../lms/lms-materials-create.controller';
import { StorageController } from '../storage/storage.controller';
import { FilesController } from './files.controller';

/**
 * Controllers that still carry legacy multipart / public-URL publication
 * handlers (FR-001). Every handler of these classes that publishes bytes is
 * marked with `@LegacyFilePath()`; the SC-001 enumeration walks this list.
 */
export const LEGACY_FILE_CONTROLLERS = [
  StorageController,
  AssignmentFileUploadsController,
  LmsMaterialsCreateController,
  DocumentsUploadController,
  CourseMaterialsWriteController,
  FilesController,
] as const;
