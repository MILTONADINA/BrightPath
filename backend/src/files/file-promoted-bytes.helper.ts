import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import type { PrismaService } from '../prisma/prisma.service';
import { FileObjectStorePort, PROMOTED_BUCKET } from './file-object-store.port';
import { sha256Hex } from './file-byte-verification.helper';
import type { FileLifecycleScope } from './file-lifecycle.types';
import {
  LifecycleFileRow,
  quarantineWithConflict,
} from './file-lifecycle-record.helper';
import { hasPromotedIntegrity } from './file-lifecycle-view.helper';

/**
 * Read ONLY the promoted exact version (never the mutable staging path) and
 * prove its bytes still equal the verified digest. Any mismatch or missing
 * promotion moves the object to CONFLICT with a conflict identity (FR-006).
 */
export async function readVerifiedPromotedBytes(
  prisma: PrismaService,
  store: FileObjectStorePort,
  scope: FileLifecycleScope,
  row: LifecycleFileRow,
): Promise<Buffer> {
  if (!hasPromotedIntegrity(row) || !row.promoted_object_ref) {
    throw new DomainException(
      ErrorCode.FILE_QUARANTINED,
      'The file has no promoted immutable version.',
    );
  }
  const promoted = await store.readObject(
    PROMOTED_BUCKET,
    row.promoted_object_ref,
  );
  if (!promoted || sha256Hex(promoted.bytes) !== row.verified_digest) {
    return quarantineWithConflict(prisma, scope, row, 'PROMOTED_BYTES_CHANGED');
  }
  return promoted.bytes;
}
