import { Inject, Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-codes';
import {
  FILES_USE_GRANT_SOURCE,
  FILES_USE_OPERATION_PROFILE,
  FilesUseGrantSource,
  FilesUseOperationProfile,
} from '../../common/capabilities/durable-process-files-use.capabilities';
import { assertFilesUseOperationEnabled } from './files-use-profile.guard';
import { FILES_RECORD_RESOLVERS, FileRecordResolver } from './files-use-policy';
import { ATTACHABLE_STATE } from './files-use-states';
import {
  authorizeRecordCapability,
  FilesUseCaller,
  loadScopedFileObject,
  lockFileObjectState,
  writeFilesUseAudit,
} from './files-use-scope.helper';
import {
  assertAttachPreconditions,
  AttachmentRow,
  findIntentReplay,
  isUniqueViolation,
  toAttachmentResponse,
} from './files-attach.helper';
import {
  DurableProcessAttachFileDto,
  DurableProcessAttachmentResponseDto,
} from './dto/files-use-attach.dto';

/**
 * FR-006 / BP-FILE-ATTACH-001: link one conclusively USABLE object to one
 * authorized business record and purpose.
 *
 * Separate authority from confirmation: `file.attach` is checked on the
 * record, and the object must be USABLE (scan concluded) — a confirmed but
 * still QUARANTINED object is refused even when bytes and digest were valid
 * (BP-BLUEPRINT-0638-AC-001). Nothing here ever returns bytes, a path or a URL.
 */
@Injectable()
export class FilesAttachService {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(FILES_USE_OPERATION_PROFILE)
    private readonly profile: FilesUseOperationProfile,
    @Inject(FILES_USE_GRANT_SOURCE)
    private readonly grants: FilesUseGrantSource,
    @Inject(FILES_RECORD_RESOLVERS)
    private readonly resolvers: readonly FileRecordResolver[],
  ) {}

  async attach(
    objectId: string,
    dto: DurableProcessAttachFileDto,
    caller: FilesUseCaller,
  ): Promise<DurableProcessAttachmentResponseDto> {
    assertFilesUseOperationEnabled(this.profile, 'attach');

    // Cross-tenant, cross-school and cross-caller objects are all the same 404:
    // only the uploader may attach the object it reserved.
    const object = await loadScopedFileObject(this.prisma, caller, objectId, {
      created_by: caller.userId,
    });

    const authority = { grants: this.grants, resolvers: this.resolvers };
    const replay = await findIntentReplay(
      this.prisma,
      object,
      caller,
      dto,
      authority,
    );
    if (replay) return toAttachmentResponse(replay, true);

    assertAttachPreconditions(object, dto);

    try {
      const row = await this.prisma.$transaction(async (tx) => {
        const locked = await lockFileObjectState(tx, object);
        // Re-read under the row lock: a scan verdict, expiry or purge that
        // landed after the first read wins.
        if (!locked || locked.state !== ATTACHABLE_STATE) {
          throw new DomainException(
            ErrorCode.FILE_NOT_USABLE,
            'The file is not available for attachment',
          );
        }
        await authorizeRecordCapability({
          tx,
          grants: this.grants,
          resolvers: this.resolvers,
          capability: 'file.attach',
          caller,
          organizationId: object.organization_id,
          recordType: dto.record_ref.type,
          recordId: dto.record_ref.id,
          purpose: dto.purpose,
        });
        await this.assertNoConflictingLink(tx, object, dto);
        const created = (await tx.file_attachments.create({
          data: {
            object_id: object.id,
            tenant_id: object.tenant_id,
            organization_id: object.organization_id,
            record_type: dto.record_ref.type,
            record_id: dto.record_ref.id,
            purpose: dto.purpose,
            intent_id: dto.intent_id,
            created_by: caller.userId,
          },
        })) as AttachmentRow;
        await writeFilesUseAudit(tx, {
          tenantId: object.tenant_id,
          organizationId: object.organization_id,
          userId: caller.userId,
          action: 'file.attach',
          resourceType: 'file_attachment',
          resourceId: created.id,
          changes: {
            object_id: object.id,
            record_type: dto.record_ref.type,
            record_id: dto.record_ref.id,
            purpose: dto.purpose,
            intent_id: dto.intent_id,
          },
        });
        return created;
      });
      return toAttachmentResponse(row, false);
    } catch (e) {
      if (isUniqueViolation(e)) {
        // A concurrent identical intent may have won the race: replay it.
        const raced = await findIntentReplay(
          this.prisma,
          object,
          caller,
          dto,
          authority,
        );
        if (raced) return toAttachmentResponse(raced, true);
        throw new DomainException(
          ErrorCode.FILE_ATTACH_DUPLICATE,
          'This file is already linked to that record for that purpose',
        );
      }
      throw e;
    }
  }

  /**
   * One object links to ONE record and purpose. Any existing link — active or
   * revoked — blocks a new one: a duplicate is a conflict, a link to another
   * record is cross-record reuse, and a revoked link is not silently revived.
   */
  private async assertNoConflictingLink(
    tx: Prisma.TransactionClient,
    object: { id: string; tenant_id: string; organization_id: string },
    dto: DurableProcessAttachFileDto,
  ): Promise<void> {
    const existing = await tx.file_attachments.findFirst({
      where: {
        object_id: object.id,
        tenant_id: object.tenant_id,
        organization_id: object.organization_id,
      },
      select: { record_type: true, record_id: true, purpose: true },
    });
    if (!existing) return;
    const same =
      existing.record_type === dto.record_ref.type &&
      existing.record_id === dto.record_ref.id &&
      existing.purpose === dto.purpose;
    throw new DomainException(
      same
        ? ErrorCode.FILE_ATTACH_DUPLICATE
        : ErrorCode.FILE_ATTACH_ALREADY_LINKED,
      same
        ? 'This file is already linked to that record for that purpose'
        : 'This file is already linked to another record',
    );
  }
}
