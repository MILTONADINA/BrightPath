import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { AuthoritySourceResolver } from '../auth/role-grants/authority-source.resolver';
import { isReleaseRestrictedRuntime } from '../common/guards/release-admission.guard';
import { DomainException, ErrorCode } from '../common/errors';
import { COUNTRY_PROFILE_CAPABILITIES } from '../common/capabilities/country-profiles.capabilities';
import {
  assertCountryProfileCapability,
  findCatalogueVersion,
  findCurrentSelection,
  isCatalogueOperator,
  listCatalogue,
  loadSelectedRuleSet,
  selectCountryProfile,
  toSelection,
  toSummary,
  toVersion,
  updateLabelSet,
  upsertCatalogueVersion,
} from './country-profiles.helper';
import {
  schoolPrincipalOf,
  type CountryProfileCaller,
} from './country-profiles-caller.helper';
import {
  assertCountryProfileOperationReleased,
  COUNTRY_PROFILE_RELEASE_OPERATIONS as RELEASE_OPS,
  type CountryProfileReleaseOperation,
} from './country-profiles-release.helper';
import { publicationBlockers } from './country-evidence-refs.helper';
import {
  assertStillPublisher,
  releasedWhenRefused,
} from './country-profiles-publisher.helper';
import {
  validateContact,
  validateName,
} from './country-profiles-locale.helper';
import type {
  CountryProfilePageQueryDto,
  CountryProfileSelectDto,
  CountryProfileUpdateLabelSetDto,
  CountryProfileUpsertDto,
  CountryProfileValidateContactDto,
  CountryProfileValidateNameDto,
} from './dto/country-profiles.dto';

export type { CountryProfileCaller };

/**
 * Feature 11 — country-profile catalogue, tenant selection and locale
 * validation (FR-004, FR-005, FR-006, FR-009, FR-010; US-11.2).
 *
 * Selecting a profile never activates an operation, provider or language
 * (FR-010). All routes stay behind the global ReleaseAdmissionGuard until LB-09
 * assigns catalogue operation ids; select and catalogue upsert also require the
 * active release profile to admit them (FR-007, country-profiles-release.helper).
 */
@Injectable()
export class CountryProfilesService {
  private readonly logger = new Logger(CountryProfilesService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly sources: AuthoritySourceResolver,
  ) {}

  /** Second lock of a release-restricted runtime only. */
  private assertReleased(operation: CountryProfileReleaseOperation): void {
    if (isReleaseRestrictedRuntime(process.env))
      assertCountryProfileOperationReleased(this.logger, operation);
  }

  /** GET /settings/country-profiles — tenant-agnostic catalogue read. */
  async list(actorId: string, query: CountryProfilePageQueryDto) {
    const operator = await isCatalogueOperator(this.sources, actorId);
    return listCatalogue(this.prisma, query, operator);
  }

  /** GET /settings/country-profiles/:code/versions/:version */
  async getVersion(actorId: string, code: string, version: number) {
    const operator = await isCatalogueOperator(this.sources, actorId);
    const row = await findCatalogueVersion(
      this.prisma,
      code,
      version,
      operator,
    );
    // Only an operator is ever answered a proposal.
    return row.status === 'PROPOSAL'
      ? {
          ...toVersion(row),
          publication_blockers: await publicationBlockers(this.prisma, row),
        }
      : toVersion(row);
  }

  /** GET /settings/country-profile — caller's tenant AND school. */
  async getSelection(caller: CountryProfileCaller) {
    const principal = await schoolPrincipalOf(this.prisma, caller);
    const selection = await findCurrentSelection(
      this.prisma,
      principal.tenantId,
      principal.organizationId,
    );
    if (!selection) return { selection: null, profile: null };
    const profile = await this.prisma.country_profile_versions.findUnique({
      where: {
        country_code_version: {
          country_code: selection.country_code,
          version: selection.version,
        },
      },
    });
    return {
      selection: toSelection(selection),
      profile: profile ? toSummary(profile) : null,
    };
  }

  /** PUT /settings/country-profile */
  async select(caller: CountryProfileCaller, dto: CountryProfileSelectDto) {
    // FR-007: release admission before any domain read.
    this.assertReleased(RELEASE_OPS.SELECT);
    const principal = await schoolPrincipalOf(this.prisma, caller);
    await assertCountryProfileCapability(
      this.prisma,
      principal,
      COUNTRY_PROFILE_CAPABILITIES.SELECT,
    );
    const selection = await selectCountryProfile(this.prisma, principal, dto);
    this.logger.log(
      `country_profile.selected profile=${selection.country_code}:${selection.version} outcome=ok`,
    );
    return selection;
  }

  /** POST /settings/locale/validate-contact — rules from the selected version only. */
  async validateContact(
    caller: CountryProfileCaller,
    dto: CountryProfileValidateContactDto,
  ) {
    const principal = await schoolPrincipalOf(this.prisma, caller);
    const loaded = await loadSelectedRuleSet(this.prisma, principal);
    const verdict = validateContact(loaded.ruleSet, dto.kind, dto.value);
    if (!verdict.valid) {
      // Counts and rule ids only; the submitted value is never logged.
      this.logger.log(
        `contact.validation.rejected profile=${loaded.country_code}:${loaded.version} ` +
          `rules=${verdict.reasons.map((r) => `${r.rule_id}/${r.code}`).join(',')}`,
      );
    }
    return {
      ...verdict,
      reasons: [...verdict.reasons],
      profile_country_code: loaded.country_code,
      profile_version: loaded.version,
    };
  }

  /** POST /settings/locale/validate-name — never normalizes a name. */
  validateName(dto: CountryProfileValidateNameDto) {
    const verdict = validateName(null, dto.value);
    return { ...verdict, reasons: [...verdict.reasons] };
  }

  /** PUT /settings/locale/labels */
  async updateLabels(
    caller: CountryProfileCaller,
    dto: CountryProfileUpdateLabelSetDto,
  ) {
    const principal = await schoolPrincipalOf(this.prisma, caller);
    await assertCountryProfileCapability(
      this.prisma,
      principal,
      COUNTRY_PROFILE_CAPABILITIES.LABELS_MANAGE,
    );
    const loaded = await loadSelectedRuleSet(this.prisma, principal);
    return updateLabelSet(
      this.prisma,
      principal,
      loaded.ruleSet.label_sets,
      dto,
    );
  }

  /** PUT /platform/country-profiles/:code — platform operator only. */
  async upsertCatalogue(
    actorId: string,
    code: string,
    dto: CountryProfileUpsertDto,
    sessionId: string | null = null,
  ) {
    // Every refusal here precedes the commit, the pre-checks included.
    return releasedWhenRefused(async () => {
      this.assertReleased(RELEASE_OPS.CATALOGUE_PUBLISH);
      if (!(await isCatalogueOperator(this.sources, actorId))) {
        this.logger.warn(
          'country_profile.capability.denied operation=platform.country_profile.publish scope_class=platform',
        );
        throw new DomainException(
          ErrorCode.COUNTRY_PROFILE_CAPABILITY_REQUIRED,
          'You do not have permission to do this.',
        );
      }
      return upsertCatalogueVersion(this.prisma, actorId, code, dto, (tx) =>
        assertStillPublisher(this.sources, tx, actorId, sessionId),
      );
    });
  }
}
