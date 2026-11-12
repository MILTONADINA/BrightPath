import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { requireAppliedSchema } from '../common/pending-schema.helper';
import {
  type ThankYouDispatchFacts,
  evaluateThankYouDispatch,
} from '../common/graph-institution-model-policy-helper';
import {
  INSTITUTION_MODEL_SCHEMA,
  type InstitutionModelContext,
  assertInstitutionScope,
  auditInstitutionModel,
  intentConflict,
  intentDigest,
} from './institution-model-scope.helper';
import { InstitutionModelSandboxAdapter } from './institution-model-sandbox-adapter';
import { QueueThankYouDto } from './dto/institution-model.dto';

const feature = INSTITUTION_MODEL_SCHEMA[0];
const migration = INSTITUTION_MODEL_SCHEMA[1];

/** FR-012: a queued message is rechecked against current consent at dispatch. */
@Injectable()
export class InstitutionModelMessagingService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly sandbox: InstitutionModelSandboxAdapter,
  ) {}

  async queue(ctx: InstitutionModelContext, dto: QueueThankYouDto) {
    await assertInstitutionScope(this.prisma, ctx);
    const digest = intentDigest({
      subject_id: dto.subject_id,
      recipient_id: dto.recipient_id,
      purpose_id: dto.purpose_id,
      channel: dto.channel,
      body_fields: dto.body_fields,
      necessity_approved: dto.necessity_approved,
      delivery_mode: dto.delivery_mode,
      claims_provider_confirmation: dto.claims_provider_confirmation,
    });
    return requireAppliedSchema(feature, migration, async () => {
      const prior = await this.prisma.institution_thank_you_messages.findFirst({
        where: {
          tenant_id: ctx.tenantId,
          organization_id: ctx.organizationId,
          intent_id: dto.intent_id,
        },
      });
      if (prior) {
        if (prior.intent_digest !== digest) throw intentConflict();
        return prior;
      }
      return this.prisma.$transaction(async (tx) => {
        const row = await tx.institution_thank_you_messages.create({
          data: {
            tenant_id: ctx.tenantId,
            organization_id: ctx.organizationId,
            subject_id: dto.subject_id,
            queued_recipient_id: dto.recipient_id,
            purpose_id: dto.purpose_id,
            channel: dto.channel,
            body_fields: dto.body_fields,
            necessity_approved: dto.necessity_approved,
            delivery_mode: dto.delivery_mode,
            claims_provider_confirmation: dto.claims_provider_confirmation,
            intent_id: dto.intent_id,
            intent_digest: digest,
            created_by: ctx.userId,
          },
        });
        await auditInstitutionModel(
          tx,
          ctx,
          'institution_model.thank_you.queued',
          'institution_thank_you_message',
          row.id,
          { purpose_id: dto.purpose_id, channel: dto.channel },
        );
        return row;
      });
    });
  }

  /** Rechecks consent and recipient against current facts right before the effect. */
  async dispatch(ctx: InstitutionModelContext, messageId: string) {
    await assertInstitutionScope(this.prisma, ctx);
    return requireAppliedSchema(feature, migration, async () => {
      const message =
        await this.prisma.institution_thank_you_messages.findFirst({
          where: {
            id: messageId,
            tenant_id: ctx.tenantId,
            organization_id: ctx.organizationId,
          },
        });
      if (!message) throw new NotFoundException('Thank-you message not found');
      if (message.status === 'refused') throw this.denied(message.refusal);
      if (message.status !== 'queued') return message;

      const consent = await this.prisma.institution_message_consents.findFirst({
        where: {
          tenant_id: ctx.tenantId,
          organization_id: ctx.organizationId,
          subject_id: message.subject_id,
          purpose_id: message.purpose_id,
          channel: message.channel,
        },
      });
      const facts: ThankYouDispatchFacts = {
        consentGranted: consent?.consent_granted ?? false,
        consentPurposeId: consent?.purpose_id ?? '',
        consentChannel: consent?.channel ?? '',
        queuedPurposeId: message.purpose_id,
        queuedChannel: message.channel,
        purposeEnabled: consent?.purpose_enabled ?? false,
        channelEnabled: consent?.channel_enabled ?? false,
        queuedRecipientId: message.queued_recipient_id,
        currentRecipientId: consent?.current_recipient_id ?? '',
        bodyFields: message.body_fields,
        necessityApproved: message.necessity_approved,
        deliveryMode:
          message.delivery_mode as ThankYouDispatchFacts['deliveryMode'],
        claimsProviderConfirmation: message.claims_provider_confirmation,
      };
      const verdict = evaluateThankYouDispatch(facts);
      if (!verdict.allowed) {
        await this.prisma.$transaction(async (tx) => {
          await tx.institution_thank_you_messages.updateMany({
            where: { id: messageId, ...this.scope(ctx), status: 'queued' },
            data: {
              status: 'refused',
              refusal: verdict.refusal,
              dispatched_at: new Date(),
            },
          });
          await auditInstitutionModel(
            tx,
            ctx,
            'institution_model.thank_you.refused',
            'institution_thank_you_message',
            messageId,
            { refusal: verdict.refusal },
          );
        });
        throw this.denied(verdict.refusal);
      }
      const receipt =
        message.delivery_mode === 'provider'
          ? this.sandbox.send(messageId).receiptRef
          : null;
      return this.prisma.$transaction(async (tx) => {
        const moved = await tx.institution_thank_you_messages.updateMany({
          where: { id: messageId, ...this.scope(ctx), status: 'queued' },
          data: {
            status: receipt ? 'sent_sandbox' : 'recorded_manual',
            sandbox_receipt_ref: receipt,
            dispatched_at: new Date(),
          },
        });
        if (moved.count !== 1) {
          throw new ConflictException({
            code: 'INSTITUTION_MODEL.THANK_YOU.ALREADY_DISPATCHED',
          });
        }
        await auditInstitutionModel(
          tx,
          ctx,
          'institution_model.thank_you.dispatched',
          'institution_thank_you_message',
          messageId,
          { mode: message.delivery_mode },
        );
        return tx.institution_thank_you_messages.findFirst({
          where: { id: messageId, ...this.scope(ctx) },
        });
      });
    });
  }

  private scope(ctx: InstitutionModelContext) {
    return { tenant_id: ctx.tenantId, organization_id: ctx.organizationId };
  }

  private denied(refusal: string | null) {
    return new ConflictException({
      code: 'INSTITUTION_MODEL.THANK_YOU.DISPATCH_DENIED',
      refusal,
    });
  }
}
