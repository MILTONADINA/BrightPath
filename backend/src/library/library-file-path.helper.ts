import { BadRequestException } from '@nestjs/common';

/**
 * Storage object keys a shared resource lists must live under the caller's own
 * tenant prefix (`<tenantId>/...`), the same gate StorageService applies when
 * it signs one. Refusing a foreign prefix at write time stops a resource from
 * naming another tenant's object.
 */
export function assertFilePathsInTenant(
  tenantId: string,
  filePaths: readonly string[] | undefined,
): void {
  if (filePaths?.some((p) => !p.startsWith(`${tenantId}/`))) {
    throw new BadRequestException(
      'file_paths must live under the caller tenant prefix',
    );
  }
}
