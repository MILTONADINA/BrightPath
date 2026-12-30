import {
  ConflictException,
  ForbiddenException,
  Injectable,
  UnprocessableEntityException,
} from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import {
  saveRegistrationDraft,
  type SectionPlacementMode,
} from '../academic/tertiary-registration.helper';
import type { UniversityAuthorizationContext } from './university-authorization-context.helper';
import type { SaveRegistrationDraftDto } from './dto/tertiary-registration-draft.dto';
import { TertiaryCapabilityGrants } from './university-capability-grants';
import {
  membershipActive,
  resolveLearnerAccess,
} from './university-learner-access.helper';
import {
  REGISTRATION_DRAFT_REFUSALS,
  assertSelectionsAvailable,
  buildDraftView,
  replaceDraft,
  runDraftSerializable,
  type RegistrationDraftView,
} from './university-registration-draft.helper';
import { publishedVersion } from './registration-policies/policy-read.helper';

/**
 * UniversityRegistrationDraftService — FR-023 / BP-TERTIARY-REGISTRATION-DRAFT-001.
 * Creates, replaces or discards one advisory draft per learner, programme and
 * period in a Serializable transaction. A draft reserves no capacity and creates
 * no enrolment, fee or message; a refusal or conflict writes nothing, so the
 * prior draft is never lost. Replace and discard are compare-and-set on the
 * version and idempotent by the last applied intent.
 */
@Injectable()
export class UniversityRegistrationDraftService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly grants: TertiaryCapabilityGrants,
  ) {}

  save(
    context: UniversityAuthorizationContext,
    dto: SaveRegistrationDraftDto,
  ): Promise<RegistrationDraftView> {
    return runDraftSerializable(this.prisma, (tx) =>
      this.saveIn(tx, context, dto),
    );
  }

  private async saveIn(
    tx: Prisma.TransactionClient,
    context: UniversityAuthorizationContext,
    dto: SaveRegistrationDraftDto,
  ): Promise<RegistrationDraftView> {
    const leaf = {
      tenant_id: context.tenantId,
      organization_id: dto.organization_id,
    };
    const access = await resolveLearnerAccess(
      tx,
      this.grants,
      context,
      dto,
      'TERTIARY_DRAFT_DELEGATE',
      'DRAFT_DELEGATE_AUTHORITY_REFUSED',
    );
    const scope = {
      ...leaf,
      student_id: dto.student_id,
      programme_key: dto.programme_key,
      period_key: dto.period_key,
    };
    const existing = await tx.tertiary_registration_drafts.findFirst({
      where: scope,
    });
    const sameIntent = await tx.tertiary_registration_drafts.findFirst({
      where: { tenant_id: context.tenantId, last_intent_id: dto.intent_id },
    });
    if (sameIntent) {
      if (sameIntent.id !== existing?.id) {
        throw new ConflictException({
          code: 'INTENT_ID_REUSED',
          message: 'intent_id was already used for a different draft',
        });
      }
      return buildDraftView(tx, leaf, 'replayed', sameIntent);
    }
    if (
      !(await membershipActive(tx, leaf, dto.student_id, dto.programme_key))
    ) {
      throw new ForbiddenException({
        code: 'DRAFT_MEMBERSHIP_REVOKED',
        message: 'The learner has no active membership in this programme',
      });
    }
    const version = await publishedVersion(
      tx,
      leaf,
      'section',
      new Date(),
      dto.programme_key,
    );
    const [policy, published] = await Promise.all([
      tx.tertiary_section_policies.findFirst({
        where: { ...leaf, programme_key: dto.programme_key, version },
      }),
      tx.tertiary_offering_publications.findMany({
        where: {
          ...leaf,
          programme_key: dto.programme_key,
          period_key: dto.period_key,
          offering_id: { in: dto.selections.map((s) => s.offering_id) },
        },
        // unique (tenant_id, offering_id): one publication per selection.
        take: dto.selections.length,
      }),
    ]);
    if (!policy) {
      throw new UnprocessableEntityException({
        code: 'DRAFT_POLICY_UNCONFIGURED',
        message: 'No section placement policy is configured for this programme',
      });
    }
    await assertSelectionsAvailable(tx, leaf, dto, published.length);
    const verdict = saveRegistrationDraft({
      principal: { learnerId: access.learnerId, schoolId: dto.organization_id },
      existing: existing
        ? {
            learnerId: existing.student_id,
            schoolId: existing.organization_id,
            programmeId: existing.programme_key,
            periodId: existing.period_key,
            choiceMode: existing.choice_mode as SectionPlacementMode,
            version: existing.version,
            selections: [],
          }
        : undefined,
      learnerId: dto.student_id,
      schoolId: dto.organization_id,
      programmeId: dto.programme_key,
      periodId: dto.period_key,
      choiceMode: dto.choice_mode,
      allowedChoiceModes: [policy.mode as SectionPlacementMode],
      baseVersion: dto.base_version,
      selections: published.map((p) => ({
        offeringId: p.offering_id,
        startsAt: p.slot_starts_at?.toISOString() ?? '',
        endsAt: p.slot_ends_at?.toISOString() ?? '',
      })),
    });
    if (verdict.status === 'refused') {
      throw REGISTRATION_DRAFT_REFUSALS[verdict.reason]();
    }
    if (!existing && dto.base_version !== 0) {
      throw REGISTRATION_DRAFT_REFUSALS.stale_draft();
    }
    const data = {
      choice_mode: dto.choice_mode,
      version: verdict.draft.version,
      selections: dto.selections.map((s) => ({
        offering_id: s.offering_id,
        section_id: s.section_id ?? null,
      })),
      discarded_at: null,
      last_intent_id: dto.intent_id,
      actor_id: context.userId,
      updated_at: new Date(),
    };
    const row = existing
      ? await replaceDraft(tx, existing.id, scope, dto.base_version, data)
      : await tx.tertiary_registration_drafts.create({
          data: { ...scope, ...data },
        });
    return buildDraftView(tx, leaf, 'saved', row);
  }
}
