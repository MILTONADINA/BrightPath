import { Inject, Injectable } from '@nestjs/common';
import { AuditService } from '../audit/audit.service';
import { PrismaService } from '../prisma/prisma.service';
import { TertiaryIssueCertificateDto } from './dto/tertiary-graduation.dto';
import {
  auditTertiary,
  createIdempotent,
  sha256Hex,
  stateConflict,
  tertiaryClock,
} from './tertiary-db.helper';
import { certificateContent } from './tertiary-graduation-rules.helper';
import { requireTransitionPolicies } from './tertiary-policy-store.helper';
import {
  TERTIARY_ISSUER_SIGNER,
  type TertiaryIssuerSigner,
} from './tertiary-ports';
import {
  resolveTertiaryCtx,
  scopeWhere,
  tertiaryNotFound,
  type TertiaryActor,
  type TertiaryCtx,
} from './tertiary-scope.helper';

const SELECT = {
  id: true,
  award_id: true,
  award_version_no: true,
  content_json: true,
  content_sha256: true,
  signature: true,
  issuer_ref: true,
  supersedes_id: true,
} as const;

/**
 * Certificate issue and revocation (FR-016, US-84.10). Exact canonical bytes are
 * content-addressed (SHA-256) and signed by the issuer adapter from the
 * authoritative award version only: a ceremony registration or a scanned seal
 * is not an input. The bytes and signature are stored once; a retry returns the
 * original, never a re-signature. A corrected award is certified by a linked
 * superseding issue; the original stays and is marked superseded by event.
 */
@Injectable()
export class TertiaryCertificateService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    @Inject(TERTIARY_ISSUER_SIGNER)
    private readonly signer: TertiaryIssuerSigner,
  ) {}

  async issue(actor: TertiaryActor, dto: TertiaryIssueCertificateDto) {
    const ctx = await resolveTertiaryCtx(
      this.prisma,
      actor,
      dto.organization_id,
    );
    const { row, replayed } = await createIdempotent({
      find: () =>
        this.prisma.tertiary_certificates.findFirst({
          where: { ...scopeWhere(ctx), intent_id: dto.intent_id },
          select: SELECT,
        }),
      expected: {
        award_id: dto.award_id,
        supersedes_id: dto.supersedes_id ?? null,
      },
      create: () => this.sign(ctx, dto),
    });
    return { ...row, replayed };
  }

  private async sign(ctx: TertiaryCtx, dto: TertiaryIssueCertificateDto) {
    await requireTransitionPolicies(
      { prisma: this.prisma, audit: this.audit },
      ctx,
      'certificate.issue',
    );
    const award = await this.prisma.tertiary_awards.findFirst({
      where: { id: dto.award_id, ...scopeWhere(ctx) },
      select: {
        id: true,
        learner_ref: true,
        award_ref: true,
        version_no: true,
        awarded_on: true,
        classification_id: true,
        supersedes_id: true,
      },
    });
    if (!award) throw tertiaryNotFound('Award');
    const newer = await this.prisma.tertiary_awards.findFirst({
      where: { supersedes_id: award.id, ...scopeWhere(ctx) },
      select: { id: true },
    });
    if (newer)
      throw stateConflict(
        'This award was corrected; certify the current award version',
      );
    const existing = await this.prisma.tertiary_certificates.findFirst({
      where: { award_id: award.id, ...scopeWhere(ctx) },
      orderBy: { issued_at: 'desc' },
      select: SELECT,
    });
    if (existing) return existing; // one issue per award version: the original bytes
    const previous = award.supersedes_id
      ? await this.prisma.tertiary_certificates.findFirst({
          where: { award_id: award.supersedes_id, ...scopeWhere(ctx) },
          orderBy: { issued_at: 'desc' },
          select: { id: true },
        })
      : null;
    if ((previous?.id ?? null) !== (dto.supersedes_id ?? null)) {
      throw stateConflict(
        'A corrected award must supersede its previous certificate by link',
      );
    }
    const classification =
      await this.prisma.tertiary_award_classifications.findFirst({
        where: { id: award.classification_id, ...scopeWhere(ctx) },
        select: { class_code: true },
      });
    const awardedOn = award.awarded_on.toISOString().slice(0, 10);
    // The issuer reference is part of the bytes, so it is fixed before hashing.
    const issuerRef = await this.signer.issuerRef();
    const content = certificateContent({
      award_id: award.id,
      award_version_no: award.version_no,
      award_ref: award.award_ref,
      learner_ref: award.learner_ref,
      awarded_on: awardedOn,
      class_code: classification?.class_code ?? 'UNKNOWN',
      issuer_ref: issuerRef,
      supersedes_certificate_id: dto.supersedes_id ?? null,
    });
    const digest = sha256Hex(content);
    const signature = await this.signer.sign(digest);
    return this.prisma.$transaction(async (tx) => {
      const created = await tx.tertiary_certificates.create({
        data: {
          ...scopeWhere(ctx),
          award_id: award.id,
          award_version_no: award.version_no,
          content_json: content,
          content_sha256: digest,
          signature,
          issuer_ref: issuerRef,
          supersedes_id: dto.supersedes_id ?? null,
          issued_by: ctx.actorId,
          issued_at: tertiaryClock.now(),
          intent_id: dto.intent_id,
        },
        select: SELECT,
      });
      await tx.tertiary_certificate_events.create({
        data: {
          ...scopeWhere(ctx),
          certificate_id: created.id,
          event: 'ISSUED',
          actor_id: ctx.actorId,
          intent_id: `issued:${created.id}`,
        },
      });
      if (dto.supersedes_id) {
        await tx.tertiary_certificate_events.create({
          data: {
            ...scopeWhere(ctx),
            certificate_id: dto.supersedes_id,
            event: 'SUPERSEDED',
            reason: 'award_corrected',
            actor_id: ctx.actorId,
            intent_id: `superseded-by:${created.id}`,
          },
        });
      }
      await auditTertiary(
        this.audit,
        ctx,
        tx,
        'tertiary_certificate',
        created.id,
        {
          award_version_no: award.version_no,
          supersedes_id: dto.supersedes_id ?? null,
        },
      );
      return created;
    });
  }
}
