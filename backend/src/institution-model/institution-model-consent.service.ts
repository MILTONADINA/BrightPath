import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { requireAppliedSchema } from '../common/pending-schema.helper';
import {
  INSTITUTION_MODEL_SCHEMA,
  type InstitutionModelContext,
  assertInstitutionScope,
  auditInstitutionModel,
} from './institution-model-scope.helper';
import { SetMessageConsentDto } from './dto/institution-model.dto';

const feature = INSTITUTION_MODEL_SCHEMA[0];
const migration = INSTITUTION_MODEL_SCHEMA[1];

/** FR-012: current consent, enablement and recipient facts, read again at dispatch. */
@Injectable()
export class InstitutionModelConsentService {
  constructor(private readonly prisma: PrismaService) {}

  async setConsent(ctx: InstitutionModelContext, dto: SetMessageConsentDto) {
    await assertInstitutionScope(this.prisma, ctx);
    const data = {
      consent_granted: dto.consent_granted,
      purpose_enabled: dto.purpose_enabled,
      channel_enabled: dto.channel_enabled,
      current_recipient_id: dto.current_recipient_id ?? null,
    };
    return requireAppliedSchema(feature, migration, () =>
      this.prisma.$transaction(async (tx) => {
        const key = {
          tenant_id: ctx.tenantId,
          organization_id: ctx.organizationId,
          subject_id: dto.subject_id,
          purpose_id: dto.purpose_id,
          channel: dto.channel,
        };
        const existing = await tx.institution_message_consents.findFirst({
          where: key,
          select: { id: true },
        });
        const row = existing
          ? await tx.institution_message_consents.update({
              where: {
                id: existing.id,
                tenant_id: ctx.tenantId,
                organization_id: ctx.organizationId,
              },
              data: { ...data, updated_at: new Date() },
            })
          : await tx.institution_message_consents.create({
              data: { ...key, ...data, created_by: ctx.userId },
            });
        await auditInstitutionModel(
          tx,
          ctx,
          'institution_model.message_consent.set',
          'institution_message_consent',
          row.id,
          { purpose_id: dto.purpose_id, channel: dto.channel, ...data },
        );
        return row;
      }),
    );
  }
}
