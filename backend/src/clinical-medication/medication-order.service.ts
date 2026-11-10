import {
  ConflictException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { randomUUID } from 'crypto';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import {
  scopeCoversOrganization,
  type ActorOrganizationScope,
} from '../common/organization-scope.helper';
import {
  MEDICATION_PRESCRIBER_PORT,
  type MedicationPrescriberPort,
} from './clinical-medication.ports';
import { orderDigest } from './medication.helper';
import {
  decideIntentReplay,
  decideMedicationOrder,
  refusalException,
} from '../common/graph-clinical-policy-helper';
import { RecordMedicationOrderDto } from './dto/record-medication-order.dto';

/**
 * US-07.3 / FR-003 (BP-HEALTH-MEDICATION-ORDER-001): an order is recorded only for
 * the exact learner by an actor holding current prescriber authority for that
 * medication. A nurse visit, a parent message or a prior administration never
 * reaches this service as a source, and the software never supplies a dose.
 */
@Injectable()
export class ClinicalMedicationOrderService {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(MEDICATION_PRESCRIBER_PORT)
    private readonly prescribers: MedicationPrescriberPort,
  ) {}

  async record(
    tenantId: string,
    actorId: string,
    scope: ActorOrganizationScope,
    dto: RecordMedicationOrderDto,
  ) {
    const learner = await this.prisma.students.findFirst({
      where: { id: dto.learner_id, tenant_id: tenantId, deleted_at: null },
      select: { id: true, organization_id: true },
    });
    // Unknown learner and learner outside the actor school answer one body.
    if (!learner || !scopeCoversOrganization(scope, learner.organization_id)) {
      throw new NotFoundException('Learner not found');
    }
    const binding = {
      tenantId,
      organizationId: learner.organization_id,
      actorId,
      intentId: dto.intent_id,
    };
    const digest = orderDigest(binding, learner.id, dto);
    const prior = await this.prisma.clinical_medication_orders.findFirst({
      where: { tenant_id: tenantId, intent_id: dto.intent_id },
    });
    const replay = decideIntentReplay(prior?.effect_digest, digest);
    if (replay === 'conflict') {
      throw new ConflictException(
        'This intent id was used for a different medication order',
      );
    }
    if (prior && replay === 'replay') return toOrderResult(prior, true);
    const authorised = await this.prescribers.prescriberHasAuthority({
      tenantId,
      organizationId: learner.organization_id,
      actorId,
      learnerId: learner.id,
      medicationRef: dto.medication_ref,
    });
    const refused = decideMedicationOrder({ prescriberAuthorised: authorised });
    if (refused) throw refusalException(refused);
    try {
      const row = await this.prisma.clinical_medication_orders.create({
        data: {
          tenant_id: tenantId,
          organization_id: learner.organization_id,
          learner_id: learner.id,
          prescriber_actor_id: actorId,
          intent_id: dto.intent_id,
          order_group_id: randomUUID(),
          version_no: 1,
          medication_ref: dto.medication_ref,
          dose_instruction_ref: dto.dose_instruction_ref,
          safety_review_ref: dto.safety_review_ref,
          effect_digest: digest,
        },
      });
      return toOrderResult(row, false);
    } catch (err) {
      // Lost race on the tenant+intent unique key: the other writer's row wins.
      if (
        err instanceof Prisma.PrismaClientKnownRequestError &&
        err.code === 'P2002'
      ) {
        throw new ConflictException(
          'This intent id was used for a different medication order',
        );
      }
      throw err;
    }
  }
}

/** Order result: references only. No learner, dose or diagnosis is returned. */
function toOrderResult(
  row: {
    id: string;
    order_group_id: string;
    version_no: number;
    medication_ref: string;
    dose_instruction_ref: string;
    safety_review_ref: string;
  },
  replayed: boolean,
) {
  return {
    id: row.id,
    order_group_id: row.order_group_id,
    version_no: row.version_no,
    medication_ref: row.medication_ref,
    dose_instruction_ref: row.dose_instruction_ref,
    safety_review_ref: row.safety_review_ref,
    replayed,
  };
}
