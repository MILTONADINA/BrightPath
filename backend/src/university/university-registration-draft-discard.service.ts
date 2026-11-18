import { Injectable, UnprocessableEntityException } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import type { UniversityAuthorizationContext } from './university-authorization-context.helper';
import type { DiscardRegistrationDraftDto } from './dto/tertiary-registration-draft.dto';
import { TertiaryCapabilityGrants } from './university-capability-grants';
import { resolveLearnerAccess } from './university-learner-access.helper';
import {
  REGISTRATION_DRAFT_REFUSALS,
  buildDraftView,
  draftChanged,
  runDraftSerializable,
  type RegistrationDraftView,
} from './university-registration-draft.helper';

/**
 * UniversityRegistrationDraftDiscardService — FR-023. Discarding keeps the row
 * with its version advanced, so a lost response replays and a stale base is
 * refused; it reserves, releases and charges nothing.
 */
@Injectable()
export class UniversityRegistrationDraftDiscardService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly grants: TertiaryCapabilityGrants,
  ) {}

  discard(
    context: UniversityAuthorizationContext,
    dto: DiscardRegistrationDraftDto,
  ): Promise<RegistrationDraftView> {
    return runDraftSerializable(this.prisma, (tx) =>
      this.discardIn(tx, context, dto),
    );
  }

  private async discardIn(
    tx: Prisma.TransactionClient,
    context: UniversityAuthorizationContext,
    dto: DiscardRegistrationDraftDto,
  ): Promise<RegistrationDraftView> {
    const leaf = {
      tenant_id: context.tenantId,
      organization_id: dto.organization_id,
    };
    await resolveLearnerAccess(
      tx,
      this.grants,
      context,
      dto,
      'TERTIARY_DRAFT_DELEGATE',
      'DRAFT_DELEGATE_AUTHORITY_REFUSED',
    );
    const existing = await tx.tertiary_registration_drafts.findFirst({
      where: {
        ...leaf,
        student_id: dto.student_id,
        programme_key: dto.programme_key,
        period_key: dto.period_key,
      },
    });
    if (!existing) {
      throw new UnprocessableEntityException({
        code: 'DRAFT_NOT_FOUND',
        message: 'There is no draft for this learner, programme and period',
      });
    }
    if (existing.last_intent_id === dto.intent_id && existing.discarded_at) {
      return buildDraftView(tx, leaf, 'replayed', existing);
    }
    if (existing.version !== dto.base_version || existing.discarded_at) {
      throw REGISTRATION_DRAFT_REFUSALS.stale_draft();
    }
    const moved = await tx.tertiary_registration_drafts.updateMany({
      where: { id: existing.id, ...leaf, version: dto.base_version },
      data: {
        version: dto.base_version + 1,
        selections: [],
        discarded_at: new Date(),
        last_intent_id: dto.intent_id,
        actor_id: context.userId,
        updated_at: new Date(),
      },
    });
    if (moved.count !== 1) throw draftChanged();
    const row = await tx.tertiary_registration_drafts.findFirstOrThrow({
      where: { id: existing.id, ...leaf },
    });
    return buildDraftView(tx, leaf, 'discarded', row);
  }
}
