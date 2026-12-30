import { ConflictException, Inject, Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { assertFileLifecycleAuthority } from './file-lifecycle-authority.helper';
import type { FileLifecycleScope } from './file-lifecycle.types';
import { DOCUMENT_PRODUCERS, DocumentProducer } from './issued-document.ports';
import { freezeSources, sourceDigest } from './issued-document-freeze.helper';
import {
  findScopedDocument,
  IssuedDocumentRow,
  IssuedDocumentView,
  toIssuedDocumentView,
  transitionDocument,
} from './issued-document-record.helper';

export interface IssuanceRequest {
  intentId: string;
  purpose: string;
  subjectId: string;
  locale: string;
  supersedesId?: string;
}

/** Resolve the producer for a purpose or refuse: no producer, no operation. */
export function producerFor(
  producers: readonly DocumentProducer[],
  purpose: string,
): DocumentProducer {
  const producer = producers.find((p) => p.purpose === purpose);
  if (!producer) {
    throw new DomainException(
      ErrorCode.RELEASE_OPERATION_DISABLED,
      'This document type is not enabled.',
    );
  }
  return producer;
}

/**
 * FR-009: an issuance binds one complete frozen source set (source digest,
 * template, locale). A correction is a NEW row linked by supersedes_id; the
 * prior artifact is retained, never edited.
 */
@Injectable()
export class IssuedDocumentRequestService {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(DOCUMENT_PRODUCERS)
    private readonly producers: readonly DocumentProducer[],
  ) {}

  async request(
    scope: FileLifecycleScope,
    input: IssuanceRequest,
  ): Promise<IssuedDocumentView> {
    await assertFileLifecycleAuthority(this.prisma, scope, 'document.request');
    const producer = producerFor(this.producers, input.purpose);
    const replay = await this.prisma.issued_documents.findFirst({
      where: {
        tenant_id: scope.tenantId,
        organization_id: scope.organizationId,
        intent_id: input.intentId,
      },
    });
    if (replay) return this.replayOrRefuse(replay, input, producer);
    if (input.supersedesId) {
      const prior = await findScopedDocument(
        this.prisma,
        scope,
        input.supersedesId,
      );
      if (
        prior.purpose !== input.purpose ||
        prior.subject_id !== input.subjectId ||
        (prior.state !== 'ISSUED' && prior.state !== 'CONFLICT')
      ) {
        throw new DomainException(
          ErrorCode.DOCUMENT_STATE_INVALID,
          'Only an issued or conflicted document of the same subject can be corrected.',
        );
      }
    }
    const created = await this.prisma.issued_documents.create({
      data: {
        tenant_id: scope.tenantId,
        organization_id: scope.organizationId,
        subject_type: producer.subjectType,
        subject_id: input.subjectId,
        purpose: input.purpose,
        state: 'REQUESTED',
        template_id: producer.templateId,
        template_version: producer.templateVersion,
        locale: input.locale,
        supersedes_id: input.supersedesId ?? null,
        intent_id: input.intentId,
        requested_by: scope.actorId,
        // Set explicitly (millisecond precision) so the compare-and-set on
        // state_changed_at matches the row it just created.
        state_changed_at: new Date(),
      },
    });
    return this.freeze(scope, created, producer);
  }

  /** REQUESTED -> SOURCE_FROZEN with the complete source set and its digest. */
  private async freeze(
    scope: FileLifecycleScope,
    row: IssuedDocumentRow,
    producer: DocumentProducer,
  ): Promise<IssuedDocumentView> {
    const sources = freezeSources(
      await producer.readSources(scope, row.subject_id),
    );
    const digest = sourceDigest({
      purpose: row.purpose,
      subjectType: row.subject_type,
      subjectId: row.subject_id,
      templateId: row.template_id,
      templateVersion: row.template_version,
      locale: row.locale,
      sources,
    });
    let frozen: boolean;
    try {
      frozen = await transitionDocument(
        this.prisma,
        scope,
        row,
        'SOURCE_FROZEN',
        'document.source_frozen',
        {
          source_digest: digest,
          source_set: sources as Prisma.InputJsonValue,
        },
      );
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        await transitionDocument(
          this.prisma,
          scope,
          row,
          'FAILED',
          'document.failed',
          {
            failure_reason: 'SOURCE_ALREADY_ISSUED',
          },
        );
        throw new DomainException(
          ErrorCode.DOCUMENT_STATE_INVALID,
          'A document for this exact source already exists.',
        );
      }
      throw error;
    }
    if (!frozen) {
      throw new DomainException(
        ErrorCode.DOCUMENT_STATE_INVALID,
        'The document changed while its source was being frozen.',
      );
    }
    return toIssuedDocumentView(
      await findScopedDocument(this.prisma, scope, row.id),
    );
  }

  private replayOrRefuse(
    row: IssuedDocumentRow,
    input: IssuanceRequest,
    producer: DocumentProducer,
  ): IssuedDocumentView {
    const same =
      row.purpose === input.purpose &&
      row.subject_id === input.subjectId &&
      row.locale === input.locale &&
      row.template_version === producer.templateVersion &&
      (row.supersedes_id ?? undefined) === input.supersedesId;
    if (!same) {
      // Same code and shape as the shared IdempotencyInterceptor.
      throw new ConflictException({
        code: 'IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST',
        message: 'This intent is already bound to different request content.',
      });
    }
    return toIssuedDocumentView(row);
  }
}
