import { Injectable } from '@nestjs/common';
import { AuditService } from '../audit/audit.service';
import { EncryptionService } from '../common/encryption.service';
import { PrismaService } from '../prisma/prisma.service';
import { CounselingActor } from './counseling-actor';
import {
  COUNSELING_CAPABILITY,
  CounselingCapabilityService,
} from './counseling-capability.service';
import { requireCaseAccess } from './counseling-case-access.helper';
import {
  NoteVersionRow,
  intentConflict,
  isUniqueViolation,
  noteRequestDigest,
  toNoteVersionDto,
  versionConflict,
} from './counseling-case-notes.helper';
import {
  CaseNotePageDto,
  CaseNotePageQueryDto,
  CaseNoteVersionDto,
  CreateCaseNoteDto,
} from './dto/case-note.dto';
import { counselingAuditFact } from './counseling-audit-fact.helper';
import { callerCursorArgs } from '../common/keyset-pagination.helper';

const RESOURCE = 'CounselingCaseNote';

/**
 * Append-only professional case notes (FR-001). Every write requires the
 * note capability and a current assignment to the case (FR-007). An amendment
 * is a new version that links to its predecessor; no version is ever updated
 * or deleted. Bodies are encrypted at rest and decrypted only on this
 * capability-checked path.
 */
@Injectable()
export class CounselingCaseNotesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly encryption: EncryptionService,
    private readonly audit: AuditService,
    private readonly capability: CounselingCapabilityService,
  ) {}

  async appendNote(
    actor: CounselingActor,
    caseId: string,
    dto: CreateCaseNoteDto,
  ): Promise<CaseNoteVersionDto> {
    const digest = noteRequestDigest(caseId, dto);
    try {
      return await this.writeVersion(actor, caseId, dto, digest);
    } catch (err) {
      if (!isUniqueViolation(err)) throw err;
      // A concurrent writer committed first. Replay the stored outcome when it
      // was this intent; otherwise the base version is stale, so 409.
      return this.writeVersion(actor, caseId, dto, digest).catch((retry) => {
        if (isUniqueViolation(retry)) throw versionConflict();
        throw retry;
      });
    }
  }

  private writeVersion(
    actor: CounselingActor,
    caseId: string,
    dto: CreateCaseNoteDto,
    digest: string,
  ): Promise<CaseNoteVersionDto> {
    return this.prisma.$transaction(async (tx) => {
      const found = await requireCaseAccess(
        tx,
        { capability: this.capability, audit: this.audit },
        {
          tenantId: actor.tenantId,
          actorId: actor.actorId,
          caseId,
          capability: COUNSELING_CAPABILITY.NOTE_WRITE,
          operation: 'counseling.note.append',
        },
      );
      const scope = {
        tenant_id: actor.tenantId,
        case_id: found.id,
      };
      const prior = await tx.counseling_case_note_versions.findFirst({
        where: { ...scope, intent_id: dto.intent_id },
      });
      if (prior) {
        if (prior.request_digest !== digest) throw intentConflict();
        return toNoteVersionDto(
          prior,
          this.encryption.decrypt(prior.body_encrypted),
        );
      }
      const latest = await tx.counseling_case_note_versions.findFirst({
        where: scope,
        orderBy: { version: 'desc' },
      });
      const current = latest?.version ?? 0;
      if (dto.base_version !== undefined && dto.base_version !== current) {
        throw versionConflict();
      }
      const row = await tx.counseling_case_note_versions.create({
        data: {
          tenant_id: actor.tenantId,
          organization_id: found.organization_id,
          case_id: found.id,
          version: current + 1,
          prev_version_id: latest?.id ?? null,
          author_principal_id: actor.actorId,
          body_encrypted: this.encryption.encrypt(dto.body),
          intent_id: dto.intent_id,
          request_digest: digest,
        },
      });
      await this.audit.logAwait(
        {
          tenantId: actor.tenantId,
          userId: actor.actorId,
          action: 'CREATE',
          resourceType: RESOURCE,
          changes: counselingAuditFact({
            category: 'note',
            scope: 'note.version.appended',
            purpose: COUNSELING_CAPABILITY.NOTE_WRITE,
            extra: { version: row.version },
          }),
        },
        { tx },
      );
      return toNoteVersionDto(row, dto.body);
    });
  }

  async listNotes(
    actor: CounselingActor,
    caseId: string,
    query: CaseNotePageQueryDto,
  ): Promise<CaseNotePageDto> {
    const found = await requireCaseAccess(
      this.prisma,
      { capability: this.capability, audit: this.audit },
      {
        tenantId: actor.tenantId,
        actorId: actor.actorId,
        caseId,
        capability: COUNSELING_CAPABILITY.NOTE_READ,
        operation: 'counseling.note.list',
      },
    );
    const rows: NoteVersionRow[] =
      await this.prisma.counseling_case_note_versions.findMany({
        where: {
          tenant_id: actor.tenantId,
          organization_id: found.organization_id,
          case_id: found.id,
        },
        orderBy: { version: 'desc' },
        take: query.limit + 1,
        ...callerCursorArgs(query.cursor),
      });
    await this.audit.logAwait({
      tenantId: actor.tenantId,
      userId: actor.actorId,
      action: 'READ',
      resourceType: RESOURCE,
      changes: counselingAuditFact({
        category: 'note',
        scope: 'note.list',
        purpose: COUNSELING_CAPABILITY.NOTE_READ,
      }),
    });
    const page = rows.slice(0, query.limit);
    return {
      items: page.map((row) =>
        toNoteVersionDto(row, this.encryption.decrypt(row.body_encrypted)),
      ),
      next_cursor: rows.length > query.limit ? page[page.length - 1].id : null,
    };
  }
}
