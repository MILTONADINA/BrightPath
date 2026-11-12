import type { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import {
  FileIssuanceCapability,
  rolesHoldFileIssuanceCapability,
} from '../common/capabilities/file-issuance.capabilities';
import { operationalSchoolExists } from '../common/operational-school-scope.helper';
import type { FileLifecycleScope } from './file-lifecycle.types';

/**
 * Each lifecycle step checks its own capability (reserve, confirm, promote,
 * scan, attach, read are separate authorities) and the exact operational
 * school leaf. Grants are deny-by-default (OWNER-GRANT-001 undecided). The
 * denial is uniform and carries no path, filename or protected identifier.
 */
export async function assertFileLifecycleAuthority(
  prisma: PrismaService,
  scope: FileLifecycleScope,
  capability: FileIssuanceCapability,
): Promise<void> {
  if (!rolesHoldFileIssuanceCapability(scope.roles, capability)) {
    throw new DomainException(
      ErrorCode.OPERATION_NOT_PERMITTED,
      'This step is not permitted.',
      { capability },
    );
  }
  const school = await operationalSchoolExists(
    prisma,
    scope.tenantId,
    scope.organizationId,
  );
  if (!school) {
    throw new DomainException(
      ErrorCode.OPERATION_NOT_PERMITTED,
      'This step is not permitted.',
      { capability },
    );
  }
}
