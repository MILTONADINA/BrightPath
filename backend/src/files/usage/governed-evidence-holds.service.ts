/**
 * Feature 55 GR-07 (audit J163): the product writer of evidence holds, drafted
 * by a staff member of the school and published by a person the school named.
 */
import { Inject, Injectable, Optional } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { SupabaseService } from '../../supabase/supabase.service';
import { refusal } from '../../release-control/governed/governed.errors';
import {
  REFUSING_SCHOOL_AUTHORITY,
  SCHOOL_RECORD_AUTHORITY,
  SchoolRecordAuthority,
  SchoolScope,
} from '../../release-control/governed/governed.ports';
import { GovernedRecords } from '../../release-control/governed/governed-records.service';
import {
  requireApprover,
  requireDrafter,
  requireReader,
} from '../../release-control/governed/school-record-authority';
import { storedBytesProbe } from './files-stored-bytes.helper';
import type { DraftEvidenceHoldDto } from './dto/governed-evidence-holds.dto';
import {
  EVIDENCE_HOLD_FAMILY as FAMILY,
  EvidenceHoldContent,
  applyEvidenceHold,
  assertHoldTarget,
  assertReleasable,
  holdBytesUnverified,
  holdInForce,
} from './governed-evidence-hold-apply.helper';

@Injectable()
export class EvidenceHoldsService {
  private readonly bytesListed;

  constructor(
    private readonly prisma: PrismaService,
    private readonly records: GovernedRecords,
    @Optional()
    @Inject(SCHOOL_RECORD_AUTHORITY)
    private readonly authority: SchoolRecordAuthority = REFUSING_SCHOOL_AUTHORITY,
    @Optional() supabase?: SupabaseService,
  ) {
    this.bytesListed = storedBytesProbe(supabase);
  }

  async draft(
    scope: SchoolScope,
    actorId: string,
    intentId: string,
    dto: DraftEvidenceHoldDto,
  ) {
    await requireDrafter(this.authority, scope, actorId, FAMILY);
    const content: EvidenceHoldContent = {
      action: dto.action,
      targetType: dto.targetType,
      targetId: dto.targetId,
      holdRef: dto.holdRef,
      purpose: dto.purpose,
      legalHold: dto.legalHold,
      expiresAt: dto.expiresAt ?? null,
    };
    const recordKey = `${dto.targetType}|${dto.targetId}|${dto.holdRef}`;
    return this.records.draft(
      {
        scope,
        family: FAMILY,
        recordKey,
        content: { ...content },
        actorId,
        intentId,
      },
      async () => {
        if (dto.expiresAt && new Date(dto.expiresAt) <= new Date())
          throw refusal('EVIDENCE_HOLD_EXPIRY_PAST');
        await assertHoldTarget(this.prisma, scope, content);
        if (dto.action === 'RELEASE')
          assertReleasable(await holdInForce(this.prisma, scope, recordKey));
      },
    );
  }

  async publish(
    scope: SchoolScope,
    actorId: string,
    intentId: string,
    draftId: string,
  ) {
    await requireApprover(this.authority, scope, actorId, FAMILY);
    let unverified: boolean | undefined;
    const view = await this.records.publish(
      { scope, family: FAMILY, draftId, actorId, intentId },
      async (tx, draft) => {
        unverified = await applyEvidenceHold(
          tx,
          scope,
          draft,
          this.bytesListed,
        );
      },
    );
    // A replayed key runs no projection, so the answer is read again (GR-13).
    unverified ??= await holdBytesUnverified(
      this.prisma,
      scope,
      view.content,
      this.bytesListed,
    );
    return unverified ? { ...view, bytesUnverified: true } : view;
  }

  async list(
    scope: SchoolScope,
    actorId: string,
    query: { limit?: number; after?: string },
  ) {
    await requireReader(this.authority, scope, actorId, FAMILY);
    return this.records.list(scope, FAMILY, query);
  }
}
