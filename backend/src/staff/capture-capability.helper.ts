import type { capture_capabilities } from '@prisma/client';
import {
  assertCapabilityConfig,
  CAPTURE_CHANNELS,
  monitoringSignal,
  WL_CODES,
  type CaptureChannel,
} from '../common/graph-work-and-leave-policy-helper';
import { PrismaService } from '../prisma/prisma.service';
import {
  CapabilityDto,
  HR_ROLES,
  WorkLeaveException,
  type WlActor,
} from './dto/work-and-leave.dto';
import { WlKernel } from './work-and-leave-kernel.helper';

/**
 * Capture capabilities (FR-004, FR-008, FR-009): a per-leaf, per-channel setting that is OFF by default; location and biometrics need both approval ids.
 *
 * Part of the staff work, time and leave operations (feature 43,
 * BPA-WORK-AND-LEAVE). The rules live in
 * common/graph-work-and-leave-policy-helper.ts; this class resolves the
 * caller's scope through the shared kernel, runs each effect in ONE transaction
 * together with its audit fact, and turns refusals into the HTTP contract.
 * Every query predicates tenant_id and the leaf organization_id: Prisma
 * connects as service_role and bypasses RLS.
 */

export class CaptureCapabilityHelper {
  constructor(
    private readonly prisma: PrismaService,
    private readonly k: WlKernel,
  ) {}

  private apiCapability(row: capture_capabilities) {
    return {
      organization_id: row.organization_id,
      channel: row.channel,
      enabled: row.enabled,
      impact_assessment_id: row.impact_assessment_id,
      accessible_alternative_id: row.accessible_alternative_id,
    };
  }

  /** Per-leaf channel setting: off by default; monitoring needs both approvals. */
  async putCapability(actor: WlActor, channel: string, dto: CapabilityDto) {
    await this.k.admit(actor);
    return this.k.run(
      async () => {
        if (!(CAPTURE_CHANNELS as readonly string[]).includes(channel)) {
          throw new WorkLeaveException(
            WL_CODES.CAPABILITY_CHANNEL_INVALID,
            400,
            'Unknown capture channel.',
          );
        }
        const org = await this.prisma.organizations.findFirst({
          where: { id: dto.organization_id, tenant_id: actor.tenantId },
          select: { id: true },
        });
        if (!org) throw this.k.notFound();
        await this.k.assertManages(actor, org.id, HR_ROLES);
        const typed = channel as CaptureChannel;
        const config = assertCapabilityConfig(typed, {
          enabled: dto.enabled,
          impact_assessment_id: dto.impact_assessment_id ?? null,
          accessible_alternative_id: dto.accessible_alternative_id ?? null,
        });
        return this.prisma.$transaction(async (tx) => {
          // The setting is a PUT of state: a retry (or a repeat) of what the
          // leaf already holds changes nothing and so records no second
          // change fact.
          const held = await tx.capture_capabilities.findFirst({
            where: {
              tenant_id: actor.tenantId,
              organization_id: org.id,
              channel: typed,
            },
          });
          if (
            held &&
            held.enabled === config.enabled &&
            held.impact_assessment_id === config.impact_assessment_id &&
            held.accessible_alternative_id === config.accessible_alternative_id
          ) {
            return this.apiCapability(held);
          }
          const row = await tx.capture_capabilities.upsert({
            where: {
              tenant_id_organization_id_channel: {
                tenant_id: actor.tenantId,
                organization_id: org.id,
                channel: typed,
              },
            },
            create: {
              tenant_id: actor.tenantId,
              organization_id: org.id,
              channel: typed,
              ...config,
              updated_by: actor.userId,
            },
            update: {
              ...config,
              updated_by: actor.userId,
              updated_at: new Date(),
            },
          });
          const warning = monitoringSignal({ channel: typed, ...config });
          if (warning) this.k.signal(warning, { organization_id: org.id });
          await this.k.audit(
            tx,
            actor,
            'capture.capability.changed',
            'capture_capability',
            row.id,
            {
              channel: typed,
              enabled: config.enabled,
              impact_assessment_id: config.impact_assessment_id,
              accessible_alternative_id: config.accessible_alternative_id,
              previous: held
                ? {
                    enabled: held.enabled,
                    impact_assessment_id: held.impact_assessment_id,
                    accessible_alternative_id: held.accessible_alternative_id,
                  }
                : null,
            },
          );
          return this.apiCapability(row);
        });
      },
      {
        check: [
          WL_CODES.APPROVAL_REQUIRED,
          'Turning this capture method on needs its approvals.',
        ],
      },
    );
  }
}
