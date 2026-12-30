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
import { DOCUMENT_PRODUCERS, DocumentProducer } from './issued-document.ports';
import { canRetryFrozenGeneration } from './issued-document.types';
import { freezeSources, sourceDigest } from './issued-document-freeze.helper';
import { producerFor } from './issued-document-request.service';
import {
  findScopedDocument,
  IssuedDocumentRow,
  IssuedDocumentView,
  toIssuedDocumentView,
  transitionDocument,
} from './issued-document-record.helper';

/** Content address of an issued artifact: tenant-partitioned, digest-named. */
export function artifactAddress(
  tenantId: string,
  artifactDigest: string,
): string {
  return `${tenantId}/${artifactDigest}`;
}

/**
 * FR-008 / FR-009: the backend generates the document from the FROZEN source
 * set only, stores it content-addressed, then verifies that the live
 * authoritative source still has the frozen digest. A source change yields a
 * typed conflict, never mixed-source bytes; an interruption before
 * verification issues nothing and is retried as the same frozen generation.
 */
@Injectable()
export class IssuedDocumentGenerationService {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(FILE_OBJECT_STORE) private readonly store: FileObjectStorePort,
    @Inject(DOCUMENT_PRODUCERS)
    private readonly producers: readonly DocumentProducer[],
  ) {}

  async generate(
    scope: FileLifecycleScope,
    id: string,
  ): Promise<IssuedDocumentView> {
    await assertFileLifecycleAuthority(this.prisma, scope, 'document.generate');
    const row = await findScopedDocument(this.prisma, scope, id);
    if (row.state === 'VERIFIED' || row.state === 'ISSUED')
      return toIssuedDocumentView(row);
    if (!canRetryFrozenGeneration(row)) {
      throw new DomainException(
        ErrorCode.DOCUMENT_STATE_INVALID,
        'This generation cannot be started now.',
      );
    }
    const producer = producerFor(this.producers, row.purpose);
    if (
      producer.templateVersion !== row.template_version ||
      producer.templateId !== row.template_id
    ) {
      // The frozen generation can no longer be reproduced: a corrected issue is required.
      throw new DomainException(
        ErrorCode.DOCUMENT_STATE_INVALID,
        'The template changed; request a corrected issue.',
      );
    }
    const claimed = await transitionDocument(
      this.prisma,
      scope,
      row,
      'GENERATING',
      'document.generating',
      {
        attempt_count: row.attempt_count + 1,
        failure_reason: null,
      },
    );
    if (!claimed) {
      throw new DomainException(
        ErrorCode.DOCUMENT_STATE_INVALID,
        'Another generation is in progress.',
      );
    }
    const generating = await findScopedDocument(this.prisma, scope, id);
    return this.renderVerify(scope, generating, producer);
  }

  private async renderVerify(
    scope: FileLifecycleScope,
    row: IssuedDocumentRow,
    producer: DocumentProducer,
  ): Promise<IssuedDocumentView> {
    let bytes: Buffer;
    let contentType: string;
    try {
      ({ bytes, contentType } = await producer.render(
        row.source_set as Record<string, unknown>,
        row.locale,
      ));
    } catch {
      return this.fail(scope, row, 'RENDER_FAILED');
    }
    const artifactDigest = sha256Hex(bytes);
    const ref = artifactAddress(row.tenant_id, artifactDigest);
    await this.store.writeOnce(ISSUED_BUCKET, ref, bytes, contentType);
    const stored = await this.store.readObject(ISSUED_BUCKET, ref);
    if (!stored || sha256Hex(stored.bytes) !== artifactDigest) {
      return this.fail(scope, row, 'ARTIFACT_STORE_MISMATCH');
    }

    const live = freezeSources(
      await producer.readSources(scope, row.subject_id),
    );
    const liveDigest = sourceDigest({
      purpose: row.purpose,
      subjectType: row.subject_type,
      subjectId: row.subject_id,
      templateId: row.template_id,
      templateVersion: row.template_version,
      locale: row.locale,
      sources: live,
    });
    if (liveDigest !== row.source_digest) {
      await transitionDocument(
        this.prisma,
        scope,
        row,
        'CONFLICT',
        'document.conflict',
        {
          conflict_reason: 'SOURCE_CHANGED_DURING_GENERATION',
        },
      );
      throw new DomainException(
        ErrorCode.DOCUMENT_SOURCE_CONFLICT,
        'The source changed during generation; a corrected issue is needed.',
        { documentId: row.id },
      );
    }
    await transitionDocument(
      this.prisma,
      scope,
      row,
      'VERIFIED',
      'document.verified',
      {
        artifact_digest: artifactDigest,
        artifact_ref: ref,
      },
    );
    return toIssuedDocumentView(
      await findScopedDocument(this.prisma, scope, row.id),
    );
  }

  private async fail(
    scope: FileLifecycleScope,
    row: IssuedDocumentRow,
    reason: string,
  ): Promise<never> {
    await transitionDocument(
      this.prisma,
      scope,
      row,
      'FAILED',
      'document.failed',
      { failure_reason: reason },
    );
    throw new DomainException(
      ErrorCode.DOCUMENT_STATE_INVALID,
      'Generation failed; it can be retried.',
      { reason },
    );
  }
}
