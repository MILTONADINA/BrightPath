import { Inject, Injectable } from '@nestjs/common';
import { INSTITUTION_SETUP_CAPABILITIES as CAP } from '../common/capabilities/institution-model-setup.capabilities';
import { beforeWrite } from '../common/errors/before-write.helper';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { PrismaService } from '../prisma/prisma.service';
import {
  INSTITUTION_SETUP_AUTHORITY,
  type InstitutionSetupAuthority,
} from './organization-institutions-authority';
import { OrganizationInstitutionPolicyService } from './organization-institution-policy.service';
import { OrganizationInstitutionsTaxonomyService } from './organization-institutions-taxonomy.service';
import { type SetupActor } from './organization-institutions-scope.helper';
import {
  publicationApproval,
  released,
} from './organization-institution-approval.helper';
import type { InstitutionType } from './organization-institutions-taxonomy.constants';
import type { InstitutionModelPublicationDto } from './dto/organization-institution-drafts.dto';

/**
 * Feature 62 IS-AC1..7: a second person publishes the newest draft, in the
 * version they read. The checks run under the school's lock inside the
 * transaction that writes the version.
 */
@Injectable()
export class OrganizationInstitutionPublicationsService {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(INSTITUTION_SETUP_AUTHORITY)
    private readonly authority: InstitutionSetupAuthority,
    private readonly policy: OrganizationInstitutionPolicyService,
    private readonly taxonomy: OrganizationInstitutionsTaxonomyService,
  ) {}

  async publishPolicy(
    actor: SetupActor,
    organizationId: string,
    dto: InstitutionModelPublicationDto,
    idempotencyKey: string,
  ) {
    const draft = await this.load(actor, organizationId, dto, (where) =>
      this.prisma.institution_policy_drafts.findFirst({ where }),
    );
    const version = await released(() =>
      this.policy.publish(
        actor,
        organizationId,
        {
          intent_id: dto.intent_id,
          base_version_no: draft.base_version_no || null,
          effective_from: draft.effective_from.toISOString(),
          effective_to: draft.effective_to?.toISOString() ?? null,
          age: { age_of_majority_years: draft.age_of_majority_years },
          guardian: {
            minor_requires_guardian: draft.minor_requires_guardian,
            adult_guardian_access: draft.adult_guardian_access as 'none',
          },
          calendar: {
            calendar_ref: draft.calendar_ref,
            timezone: draft.timezone,
          },
          grading: { grading_scheme_ref: draft.grading_scheme_ref },
          attendance: {
            attendance_mode: draft.attendance_mode as 'daily',
            notify_guardian_of_minor_absence:
              draft.notify_guardian_of_minor_absence,
          },
        },
        idempotencyKey,
        publicationApproval(
          this.authority,
          actor,
          organizationId,
          CAP.POLICY_PUBLISH,
          dto,
          draft,
          (tx) => tx.institution_policy_drafts,
        ),
      ),
    );
    return { ...version, published_by: actor.userId };
  }

  async publishTaxonomy(
    actor: SetupActor,
    organizationId: string,
    dto: InstitutionModelPublicationDto,
    idempotencyKey: string,
  ) {
    const draft = await this.load(actor, organizationId, dto, (where) =>
      this.prisma.institution_taxonomy_drafts.findFirst({ where }),
    );
    const { enabled_operations: _none, ...version } = await released(() =>
      this.taxonomy.append(
        actor,
        organizationId,
        {
          intent_id: dto.intent_id,
          // 0 means "no version yet": the writer reads that as null.
          base_version_no: (draft.base_version_no || null) as number,
          institution_type: draft.institution_type as InstitutionType,
          local_label: draft.local_label,
        },
        idempotencyKey,
        publicationApproval(
          this.authority,
          actor,
          organizationId,
          CAP.TAXONOMY_APPEND,
          dto,
          draft,
          (tx) => tx.institution_taxonomy_drafts,
        ),
      ),
    );
    return { ...version, published_by: actor.userId };
  }

  /** The named draft of this school, after the live grant at this school. */
  private load<T>(
    actor: SetupActor,
    organizationId: string,
    dto: InstitutionModelPublicationDto,
    find: (where: {
      id: string;
      tenant_id: string;
      organization_id: string;
    }) => Promise<T | null>,
  ): Promise<T> {
    return beforeWrite(async () => {
      const draft = await find({
        id: dto.draft_id,
        tenant_id: actor.tenantId,
        organization_id: organizationId,
      });
      if (!draft) {
        // A person with no grant here is told so, not that the draft is absent.
        await this.authority.assert(actor, CAP.POLICY_READ, organizationId);
        throw new DomainException(
          ErrorCode.RESOURCE_NOT_FOUND,
          'Draft not found',
        );
      }
      return draft;
    });
  }
}
