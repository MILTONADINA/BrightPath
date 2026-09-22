import type { Logger } from '@nestjs/common';
import type { CreateStudentDto } from './dto/create-student.dto';
import { sanitizeImportError } from '../common/errors/sanitize-import-error';

export async function runLegacyStudentBulkImport(
  rows: unknown[],
  tenantId: string,
  userId: string,
  create: (data: CreateStudentDto, userId: string) => Promise<unknown>,
  logger: Logger,
) {
  let successful = 0;
  let failed = 0;
  const errors: { row: number; message: string }[] = [];
  for (let index = 0; index < rows.length; index++) {
    try {
      await create(
        {
          ...(rows[index] as Record<string, unknown>),
          tenant_id: tenantId,
        } as unknown as CreateStudentDto,
        userId,
      );
      successful++;
    } catch (error) {
      failed++;
      errors.push({
        row: index,
        message: sanitizeImportError(logger, error, index),
      });
    }
  }
  return { successful, failed, errors, context: { tenantId, userId } };
}
