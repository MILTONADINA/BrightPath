import { createHash } from 'node:crypto';
import { Prisma } from '@prisma/client';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { CreateCaseNoteDto, CaseNoteVersionDto } from './dto/case-note.dto';

/** The stored note version fields the service reads. */
export interface NoteVersionRow {
  id: string;
  version: number;
  prev_version_id: string | null;
  author_principal_id: string;
  body_encrypted: string;
  request_digest: string;
  created_at: Date;
}

/**
 * Digest of the effect-defining content of a note request. A replay of the
 * same intent with a different digest is a conflict, never a second version.
 */
export function noteRequestDigest(
  caseId: string,
  dto: Pick<CreateCaseNoteDto, 'body' | 'base_version'>,
): string {
  return createHash('sha256')
    .update(JSON.stringify([caseId, dto.body, dto.base_version ?? null]))
    .digest('hex');
}

export function intentConflict(): DomainException {
  return new DomainException(
    ErrorCode.COUNSELING_INTENT_CONFLICT,
    'This intent was already used for a different request.',
  );
}

export function versionConflict(): DomainException {
  return new DomainException(
    ErrorCode.COUNSELING_VERSION_CONFLICT,
    'The note changed since the base version; nothing was written.',
  );
}

/** A unique-key violation from Prisma (P2002). */
export function isUniqueViolation(err: unknown): boolean {
  return (
    err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002'
  );
}

export function toNoteVersionDto(
  row: NoteVersionRow,
  body: string,
): CaseNoteVersionDto {
  return {
    id: row.id,
    version: row.version,
    prev_version_id: row.prev_version_id,
    author_principal_id: row.author_principal_id,
    body,
    created_at: row.created_at.toISOString(),
  };
}
