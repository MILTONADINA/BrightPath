import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import type { PrismaService } from '../prisma/prisma.service';
import { FILE_SIZE_LIMITS, FileCategory, isMimeTypeAllowed } from './dto';
import { verifyStagedObject } from './file-byte-verification.helper';

/** Display metadata only: never used to derive an object key or rewrite bytes. */
export function normalizeUploadFilename(name: string): string {
  const basename = name.normalize('NFC').split(/[/\\]/).pop() ?? '';
  const printable = Array.from(basename, (character) => {
    const code = character.codePointAt(0)!;
    return code < 32 || (code >= 127 && code <= 159) ? ' ' : character;
  }).join('');
  return (
    printable
      .replace(/[\u202a-\u202e\u2066-\u2069]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim()
      .replace(/^\.+/, '')
      .slice(0, 255) || 'download'
  );
}

/** Rechecked at confirmation, not just when the reservation was issued. */
export function assertUploadPurpose(
  category: string,
  mimeType: string,
  sizeBytes: bigint | number,
): void {
  if (!Object.values(FileCategory).includes(category as FileCategory)) {
    throw new DomainException(
      ErrorCode.FILE_PURPOSE_NOT_ALLOWED,
      'Unknown file purpose.',
    );
  }
  const purpose = category as FileCategory;
  if (!isMimeTypeAllowed(mimeType, purpose)) {
    throw new DomainException(
      ErrorCode.FILE_TYPE_NOT_ALLOWED,
      'This type is not allowed for this purpose.',
    );
  }
  if (
    BigInt(sizeBytes) < 1n ||
    BigInt(sizeBytes) > BigInt(FILE_SIZE_LIMITS[purpose])
  ) {
    throw new DomainException(
      ErrorCode.FILE_SIZE_EXCEEDED,
      'The file exceeds the size allowed for this purpose.',
    );
  }
}

/** Legacy metadata is provider/client-controlled: verify the downloaded bytes. */
export async function verifyLegacyReservedContent(
  prisma: PrismaService,
  input: {
    tenantId: string;
    requestedBy: string;
    path: string;
    category: FileCategory;
    intentId?: string;
  },
  bytes: Buffer,
  metadata: { mimeType: string; sizeBytes: number },
): Promise<void> {
  const intent = await prisma.file_upload_intents.findFirst({
    where: {
      ...(input.intentId ? { id: input.intentId } : {}),
      tenant_id: input.tenantId,
      requested_by: input.requestedBy,
      path: input.path,
      category: input.category,
      consumed_at: null,
      expires_at: { gt: new Date() },
    },
  });
  if (!intent) {
    throw new DomainException(
      ErrorCode.FILE_RESERVATION_INVALID,
      'The reservation is no longer open.',
    );
  }
  assertUploadPurpose(intent.category, intent.mime_type, intent.size_bytes);
  const result = verifyStagedObject(
    { version: 'confirmation', bytes },
    {
      sizeBytes: intent.size_bytes,
      mimeType: intent.mime_type,
    },
  );
  if (
    !result.ok ||
    metadata.mimeType !== intent.mime_type ||
    BigInt(metadata.sizeBytes) !== intent.size_bytes
  ) {
    throw new DomainException(
      ErrorCode.FILE_RESERVATION_INVALID,
      'The transferred bytes do not match the reservation.',
    );
  }
}
