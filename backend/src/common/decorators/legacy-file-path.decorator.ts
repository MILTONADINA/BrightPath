import { applyDecorators, SetMetadata, UseGuards } from '@nestjs/common';
import { LegacyFilePathGuard } from '../guards/legacy-file-path.guard';

export const LEGACY_FILE_PATH_KEY = 'legacyFilePathClosed';

/** Marks a handler as a closed legacy file-publication path (FR-001/FR-002). */
export const LegacyFilePath = () =>
  applyDecorators(
    SetMetadata(LEGACY_FILE_PATH_KEY, true),
    UseGuards(LegacyFilePathGuard),
  );
