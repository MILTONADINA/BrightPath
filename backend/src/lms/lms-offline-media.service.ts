import { Inject, Injectable } from '@nestjs/common';
import { AuditService } from '../audit/audit.service';
import type { LmsOfflineProfile } from '../common/graph-lms-offline-experience-policy-helper';
import {
  printRefusal,
  selectMediaRepresentation,
} from '../common/graph-lms-offline-media-policy-helper';
import { PrismaService } from '../prisma/prisma.service';
import type { LmsOfflineActor } from './lms-offline-actor';
import { LmsOfflineCapabilityService } from './lms-offline-capability.service';
import { deniedAudit, resourceNotFound } from './lms-offline-experience.helper';
import {
  printRefused,
  representationFacts,
  textAlternativeOf,
} from './lms-offline-media.helper';
import { LMS_OFFLINE_PROFILE } from './lms-offline-profile';
import type {
  LmsOfflinePrintDto,
  LmsOfflinePrintReceiptDto,
  LmsOfflineRepresentationsDto,
} from './dto/lms-offline-content.dto';

const READ = 'lms.media.representations.read';
const PRINT = 'lms.material.print';

/**
 * Media representations and printable output (FR-004, FR-008). Material and
 * representation reads carry explicit tenant AND school predicates and are
 * bounded; the text or transcript alternative is always returned so video is
 * never mandatory; printing needs its own capability and an approved policy.
 */
@Injectable()
export class LmsOfflineMediaService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly capability: LmsOfflineCapabilityService,
    @Inject(LMS_OFFLINE_PROFILE) private readonly profile: LmsOfflineProfile,
  ) {}

  async representations(
    actor: LmsOfflineActor,
    materialId: string,
    organizationId: string,
    decoders: readonly string[],
  ): Promise<LmsOfflineRepresentationsDto> {
    await this.requireMaterial(actor, materialId, organizationId, READ);
    const versions = await this.prisma.lms_media_representations.findMany({
      where: {
        tenant_id: actor.tenantId,
        organization_id: organizationId,
        material_id: materialId,
        profile_id: this.profile.id,
      },
      orderBy: [{ version_no: 'desc' }, { byte_size: 'asc' }],
      take: 100,
    });
    // One chain per profile: only its newest version speaks (a withdrawal).
    const rows = versions.filter(
      (r) => r.version_no === versions[0].version_no,
    );
    const selection = selectMediaRepresentation(
      rows.map(representationFacts),
      { decoders },
      textAlternativeOf(rows),
      new Date(),
    );
    return {
      items: rows.map((r) => ({
        id: r.id,
        codec: r.codec,
        container: r.container,
        byte_size: Number(r.byte_size),
        measured_compatible: r.measured_compatible,
      })),
      chosen_id: selection.chosenId,
      download_offered: selection.downloadOffered,
      text_alternative_ref: selection.textAlternativeRef,
    };
  }

  async print(
    actor: LmsOfflineActor,
    materialId: string,
    dto: LmsOfflinePrintDto,
  ): Promise<LmsOfflinePrintReceiptDto> {
    await this.requireMaterial(actor, materialId, dto.organization_id, PRINT);
    const rows = await this.prisma.lms_media_representations.findMany({
      where: {
        tenant_id: actor.tenantId,
        organization_id: dto.organization_id,
        material_id: materialId,
        profile_id: this.profile.id,
      },
      select: { alternative_ref: true },
      orderBy: { version_no: 'desc' },
      take: 1,
    });
    const textAlternative = textAlternativeOf(rows);
    const refusal = printRefusal({
      printPolicyRef: this.profile.printPolicyRef,
      printAuthorized: true,
      includesPrivateData: dto.include_private_data,
      policyCoversPrivateData: this.profile.printPolicyCoversPrivateData,
      accessibleOutputAvailable: textAlternative !== null,
    });
    if (refusal) throw printRefused(refusal);
    await this.audit.logAwait(
      {
        tenantId: actor.tenantId,
        userId: actor.actorId,
        action: 'CREATE',
        resourceType: 'LmsMaterialPrint',
        resourceId: materialId,
        schoolId: dto.organization_id,
        changes: {
          scope: 'print.authorized',
          intent_id: dto.intent_id,
          includes_private_data: dto.include_private_data,
        },
      },
      { failClosed: true },
    );
    return {
      material_id: materialId,
      print_policy_ref: String(this.profile.printPolicyRef),
      includes_private_data: dto.include_private_data,
      format: 'accessible_text',
      text_alternative_ref: textAlternative,
    };
  }

  /** The material in this tenant and school, and an explicit grant, or 404. */
  private async requireMaterial(
    actor: LmsOfflineActor,
    materialId: string,
    organizationId: string,
    capability: typeof READ | typeof PRINT,
  ): Promise<void> {
    const material = await this.prisma.course_materials.findFirst({
      where: {
        tenant_id: actor.tenantId,
        organization_id: organizationId,
        id: materialId,
      },
      select: { id: true },
    });
    const granted = material
      ? await this.capability.has(
          actor.tenantId,
          organizationId,
          actor.actorId,
          capability,
        )
      : false;
    if (!material || !granted) {
      this.audit.log(deniedAudit(actor, capability));
      throw resourceNotFound();
    }
  }
}
