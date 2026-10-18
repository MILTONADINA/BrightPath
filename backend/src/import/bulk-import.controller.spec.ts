import { DECORATORS } from '@nestjs/swagger';
import { ROLES_KEY, UserRole } from '../auth/roles.decorator';
import { BulkImportController } from './bulk-import.controller';
import {
  BulkImportErrorsResponseDto,
  BulkImportJobResponseDto,
  BulkImportOrganizationsResponseDto,
  BulkImportValidationResponseDto,
} from './dto/bulk-import-response.dto';

describe('BulkImportController contract', () => {
  it('exposes the import workflow only to the proven ADMIN capability', () => {
    expect(Reflect.getMetadata(ROLES_KEY, BulkImportController)).toEqual([
      UserRole.ADMIN,
    ]);
  });

  it.each([
    ['organizations', 200, BulkImportOrganizationsResponseDto],
    ['validate', 200, BulkImportValidationResponseDto],
    ['create', 202, BulkImportJobResponseDto],
    ['get', 200, BulkImportJobResponseDto],
    ['errors', 200, BulkImportErrorsResponseDto],
    ['cancel', 201, BulkImportJobResponseDto],
    ['retry', 201, BulkImportJobResponseDto],
  ] as const)('publishes the %s response schema', (method, status, type) => {
    const responses = Reflect.getMetadata(
      DECORATORS.API_RESPONSE,
      BulkImportController.prototype[method],
    ) as Record<string, { type?: unknown }>;
    expect(responses[String(status)]?.type).toBe(type);
  });
});
