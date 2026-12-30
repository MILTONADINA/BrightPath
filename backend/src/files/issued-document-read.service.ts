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
import { IssuanceState } from './issued-document.types';
import {
  findScopedDocument,
  IssuedDocumentView,
  toIssuedDocumentView,
} from './issued-document-record.helper';

export const ISSUED_DOCUMENT_PAGE_MAX = 100;

export interface IssuedDocumentListQuery {
  limit?: number;
  cursor?: string;
  state?: IssuanceState;
}

/**
 * Issued-document reads. Lists and reads come ONLY from issued_documents
 * (never the upload records table), so no upload, quarantine or scan status can be
 * listed, read or verified as an issued document (FR-011, SC-006).
 */
@Injectable()
export class IssuedDocumentReadService {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(FILE_OBJECT_STORE) private readonly store: FileObjectStorePort,
    @Inject(ISSUER_KEYRING) private readonly keyring: IssuerKeyringPort,
  ) {}

  /** Keyset page (created_at desc, id desc), at most 100, scoped before any read. */
  async list(
    scope: FileLifecycleScope,
    query: IssuedDocumentListQuery,
  ): Promise<{ items: IssuedDocumentView[]; nextCursor: string | null }> {
    await assertFileLifecycleAuthority(this.prisma, scope, 'document.read');
    const take = Math.min(
      Math.max(query.limit ?? 25, 1),
      ISSUED_DOCUMENT_PAGE_MAX,
    );
    const where = {
      tenant_id: scope.tenantId,
      organization_id: scope.organizationId,
      ...(query.state ? { state: query.state } : {}),
    };
    const after = query.cursor
      ? await findScopedDocument(this.prisma, scope, query.cursor)
      : null;
    const rows = await this.prisma.issued_documents.findMany({
      where: after
        ? {
            ...where,
            OR: [
              { created_at: { lt: after.created_at } },
              { created_at: after.created_at, id: { lt: after.id } },
            ],
          }
        : where,
      orderBy: [{ created_at: 'desc' }, { id: 'desc' }],
      take: take + 1,
    });
    const page = rows.slice(0, take);
    return {
      items: page.map((row) => toIssuedDocumentView(row)),
      nextCursor: rows.length > take ? page[page.length - 1].id : null,
    };
  }

  async get(
    scope: FileLifecycleScope,
    id: string,
  ): Promise<IssuedDocumentView> {
    await assertFileLifecycleAuthority(this.prisma, scope, 'document.read');
    return toIssuedDocumentView(
      await findScopedDocument(this.prisma, scope, id),
    );
  }

  /**
   * Bytes of an ISSUED document only, re-hashed against the artifact digest
   * and checked against the issuer signature on every read.
   */
  async readArtifact(
    scope: FileLifecycleScope,
    id: string,
  ): Promise<{ bytes: Buffer; verified: true }> {
    await assertFileLifecycleAuthority(this.prisma, scope, 'document.read');
    const row = await findScopedDocument(this.prisma, scope, id);
    if (
      row.state !== 'ISSUED' ||
      !row.artifact_ref ||
      !row.issuer_key_id ||
      !row.issuer_signature
    ) {
      throw new DomainException(
        ErrorCode.DOCUMENT_STATE_INVALID,
        'The document has not been issued.',
      );
    }
    const signed = await this.keyring.verify(
      row.issuer_key_id,
      issuancePayload(row),
      row.issuer_signature,
    );
    const stored = await this.store.readObject(ISSUED_BUCKET, row.artifact_ref);
    if (!signed || !stored || sha256Hex(stored.bytes) !== row.artifact_digest) {
      throw new DomainException(
        ErrorCode.DOCUMENT_ISSUER_REQUIRED,
        'The document could not be verified.',
      );
    }
    return { bytes: stored.bytes, verified: true };
  }
}
