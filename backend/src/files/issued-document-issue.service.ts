import { Inject, Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import {
  FILE_OBJECT_STORE,
  FileObjectStorePort,
  ISSUED_BUCKET,
} from './file-object-store.port';
import { sha256Hex } from './file-byte-verification.helper';
import { assertFileLifecycleAuthority } from './file-lifecycle-authority.helper';
import type { FileLifecycleScope } from './file-lifecycle.types';
import {
  issuancePayload,
  ISSUER_KEYRING,
  IssuerKeyringPort,
} from './issued-document.ports';
import {
  findScopedDocument,
  IssuedDocumentView,
  toIssuedDocumentView,
  transitionDocument,
} from './issued-document-record.helper';

/**
 * FR-011: issuance is its own authority. Only a backend-VERIFIED generation
 * whose stored bytes still match the artifact digest can be issued, and only
 * by binding those exact bytes to an issuer key. The input is an issued
 * document id: no file record, upload, quarantine or scan status (including
 * USABLE) is accepted, read or consulted, so none can establish issuance.
 */
@Injectable()
export class IssuedDocumentIssueService {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(FILE_OBJECT_STORE) private readonly store: FileObjectStorePort,
    @Inject(ISSUER_KEYRING) private readonly keyring: IssuerKeyringPort,
  ) {}

  async issue(
    scope: FileLifecycleScope,
    id: string,
  ): Promise<IssuedDocumentView> {
    await assertFileLifecycleAuthority(this.prisma, scope, 'document.issue');
    const row = await findScopedDocument(this.prisma, scope, id);
    if (row.state === 'ISSUED') return toIssuedDocumentView(row);
    if (row.state !== 'VERIFIED' || !row.artifact_ref || !row.artifact_digest) {
      throw new DomainException(
        ErrorCode.DOCUMENT_STATE_INVALID,
        'Only a verified document can be issued.',
      );
    }
    const stored = await this.store.readObject(ISSUED_BUCKET, row.artifact_ref);
    if (!stored || sha256Hex(stored.bytes) !== row.artifact_digest) {
      await transitionDocument(
        this.prisma,
        scope,
        row,
        'CONFLICT',
        'document.conflict',
        {
          conflict_reason: 'ARTIFACT_BYTES_CHANGED',
        },
      );
      throw new DomainException(
        ErrorCode.DOCUMENT_SOURCE_CONFLICT,
        'The generated artifact changed; a corrected issue is needed.',
      );
    }
    const key = await this.keyring.activeKey(scope.tenantId);
    if (!key) {
      throw new DomainException(
        ErrorCode.DOCUMENT_ISSUER_REQUIRED,
        'No issuer key is available.',
      );
    }
    const signature = await key.sign(issuancePayload(row));
    const issued = await transitionDocument(
      this.prisma,
      scope,
      row,
      'ISSUED',
      'document.issued',
      {
        issuer_key_id: key.keyId,
        issuer_signature: signature,
        issued_at: new Date(),
      },
    );
    if (!issued) {
      throw new DomainException(
        ErrorCode.DOCUMENT_STATE_INVALID,
        'The document changed during issuance.',
      );
    }
    return toIssuedDocumentView(
      await findScopedDocument(this.prisma, scope, id),
    );
  }
}
