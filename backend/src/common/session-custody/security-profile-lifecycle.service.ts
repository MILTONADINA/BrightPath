import { Inject, Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import {
  PLATFORM_OPERATORS,
  applyOnce,
  auditPlatformRecord,
  intentConflict,
  intentDigest,
  pageByField,
  requirePlatformOperator,
  versionRefusal,
  type PageQuery,
  type PlatformOperatorPort,
} from '../security-content/governed-record.helper';
import {
  latestProfileRow,
  publishSecurityProfile,
  type SecurityProfilePublication,
} from './security-profile-publish.helper';
import {
  parseBoundedProfileParameters,
  withProfileParameters,
} from './security-profile-columns.helper';
import { SecurityProfileVersionService } from './security-profile-version.service';

const FAMILY = 'platform.security_profile';

export interface SecurityProfileDraftInput {
  intent_id: string;
  reason: string;
  profile_id: string;
  parameters: object;
  evidence_max_age_seconds: number;
}

/**
 * Feature 33 FR-031: the lifecycle of security_profile_versions (platform
 * control-plane, no tenant). Publication never re-binds a deployment.
 */
@Injectable()
export class SecurityProfileLifecycleService {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(PLATFORM_OPERATORS)
    private readonly operators: PlatformOperatorPort,
    private readonly reader: SecurityProfileVersionService,
  ) {}

  async draft(personId: string | undefined, input: SecurityProfileDraftInput) {
    const drafter = await requirePlatformOperator(
      this.operators,
      'draft',
      FAMILY,
      personId,
    );
    const parsed = parseBoundedProfileParameters(input.parameters);
    if (!parsed.ok) {
      throw versionRefusal('INVALID', 'The parameters are not valid', {
        errors: parsed.errors,
      });
    }
    const content = {
      profile_id: input.profile_id,
      evidence_max_age_seconds: input.evidence_max_age_seconds,
      reason: input.reason,
    };
    const digest = intentDigest('security-profile.draft', {
      actor: drafter,
      content: { ...content, parameters: input.parameters },
    });
    const stored = await applyOnce({
      digest,
      find: () =>
        this.prisma.security_profile_version_drafts.findFirst({
          where: { intent_id: input.intent_id },
        }),
      collided: intentConflict,
      effect: () =>
        this.prisma.$transaction(async (tx) => {
          const latest = await latestProfileRow(tx, input.profile_id);
          const draft = await tx.security_profile_version_drafts.create({
            data: {
              ...content,
              ...parsed.columns,
              base_version: latest?.version ?? 0,
              drafted_by: drafter,
              intent_id: input.intent_id,
              request_digest: digest,
              created_at: new Date(),
            },
          });
          await auditPlatformRecord(
            tx,
            drafter,
            'security_profile.drafted',
            'SecurityProfileVersionDraft',
            draft.id,
          );
          return draft;
        }),
    });
    return withProfileParameters(stored);
  }

  async publish(
    personId: string | undefined,
    draftId: string,
    body: SecurityProfilePublication,
  ) {
    const approver = await requirePlatformOperator(
      this.operators,
      'approve',
      FAMILY,
      personId,
    );
    return publishSecurityProfile(
      this.prisma,
      this.reader,
      approver,
      draftId,
      body,
      new Date(),
    );
  }

  async listDrafts(
    personId: string | undefined,
    profileId: string,
    query: PageQuery,
  ) {
    await this.requireReader(personId);
    const scope = { profile_id: profileId };
    const page = await pageByField(
      query,
      'created_at',
      (id) =>
        this.prisma.security_profile_version_drafts.findFirst({
          where: { ...scope, id },
        }),
      (after, orderBy, take) =>
        this.prisma.security_profile_version_drafts.findMany({
          where: { ...scope, ...after },
          orderBy,
          take,
        }),
    );
    return { ...page, data: page.data.map(withProfileParameters) };
  }

  async listVersions(
    personId: string | undefined,
    profileId: string,
    query: PageQuery,
  ) {
    await this.requireReader(personId);
    const scope = { profile_id: profileId };
    return pageByField(
      query,
      'version',
      (id) =>
        this.prisma.security_profile_versions.findFirst({
          where: { ...scope, id },
        }),
      (after, orderBy, take) =>
        this.prisma.security_profile_versions.findMany({
          where: { ...scope, ...after },
          orderBy,
          take,
        }),
    );
  }

  /** The version this deployment is bound to, or the not-available state. */
  async inForce(personId: string | undefined) {
    await this.requireReader(personId);
    const binding = SecurityProfileVersionService.bindingFromEnv(process.env);
    const profile = binding ? await this.reader.loadBound(binding) : null;
    return { available: profile !== null, profile };
  }

  private async requireReader(personId: string | undefined): Promise<void> {
    const approves =
      !!personId && (await this.operators.mayApprove(FAMILY, personId));
    if (approves) return;
    await requirePlatformOperator(this.operators, 'draft', FAMILY, personId);
  }
}
