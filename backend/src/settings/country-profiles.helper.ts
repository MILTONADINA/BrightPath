import { publicationBlockers } from './country-evidence-refs.helper';
import { Logger } from '@nestjs/common';
import type {
  Prisma,
  country_profile_versions,
  tenant_country_profile_selections,
  tenant_label_sets,
} from '@prisma/client';
import type { PrismaService } from '../prisma/prisma.service';
import type { AuthoritySourceResolver } from '../auth/role-grants/authority-source.resolver';
import {
  holdsCapability,
  isStaffMemberOfSchool,
  type CapabilityHoldingClient,
} from '../auth/role-grants/school-capability-holding.helper';
import { DomainException, ErrorCode } from '../common/errors';
import { withNaturalKeyLock } from '../common/natural-key-lock.helper';
import { COUNTRY_PROFILE_CAPABILITIES } from '../common/capabilities/country-profiles.capabilities';
import { validateCountryProfileVersion } from '../common/country-profiles/profile-proposal.validator';
import {
  parseLocaleRuleSet,
  validateLabelSet,
  type LocaleRuleSet,
} from './country-profiles-locale.helper';
import {
  COUNTRY_PROFILE_STATUSES,
  type CountryProfileUpsertDto,
  type CountryProfileUpdateLabelSetDto,
  type CountryProfileSelectDto,
} from './dto/country-profiles.dto';

/**
 * Feature 11 persistence helpers (FR-004, FR-005, FR-006, FR-009, FR-010).
 *
 * Prisma runs as service_role and BYPASSES RLS: every tenant read/write here
 * carries explicit tenant_id AND organization_id predicates taken from the
 * verified principal. The catalogue (`country_profile_versions`) is the closed
 * PLATFORM_CATALOGUE class: tenant-agnostic, read-only to tenants.
 */

const logger = new Logger('CountryProfiles');
const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export interface CountryProfilePrincipal {
  readonly tenantId: string;
  readonly actorId: string;
  readonly organizationId: string;
  /** This session proved a second factor; absent counts as not proven. */
  readonly secondFactorProven?: boolean;
}

type ScopeReader = CapabilityHoldingClient &
  Pick<PrismaService, 'user_roles' | 'organizations'>;

/** A read cut short can only hide a school, never add one. */
const GRANT_SCHOOL_CAP = 200;

/** Schools where the person is staff by stored grants alone (no label row). */
async function grantSchools(
  prisma: ScopeReader,
  tenantId: string,
  actorId: string,
): Promise<string[]> {
  const rows = await prisma.access_grants.findMany({
    where: {
      tenant_id: tenantId,
      principal_id: actorId,
      scope_kind: 'SCHOOL',
      status: 'ACTIVE',
    },
    select: { organization_id: true },
    distinct: ['organization_id'],
    orderBy: { organization_id: 'asc' },
    take: GRANT_SCHOOL_CAP,
  });
  const schools: string[] = [];
  const now = new Date();
  for (const { organization_id: id } of rows) {
    if (id && (await isStaffMemberOfSchool(tenantId, id, actorId, now, prisma)))
      schools.push(id);
  }
  return schools;
}

/**
 * Resolve the caller's leaf school from the verified principal. A requested
 * school (x-organization-id) must be one the caller is staff of by stored grant
 * or holds a role row in (or holds a tenant-wide row) AND belong to the
 * caller's tenant; otherwise the scope is foreign and answers 404. Without a
 * header exactly one such school must exist; anything else is ambiguous. This
 * only finds the school: each act is then decided by its named capability.
 */
export async function resolveCountryProfilePrincipal(
  prisma: ScopeReader,
  tenantId: string,
  actorId: string,
  requestedOrganizationId: unknown,
): Promise<CountryProfilePrincipal> {
  const roleRows = await prisma.user_roles.findMany({
    // prisma-scan-allow-unbounded: an authorization decision needs the caller's
    // complete role set; DISTINCT bounds it by role catalogue x caller schools.
    where: { user_id: actorId, tenant_id: tenantId },
    select: { role: true, organization_id: true },
    distinct: ['role', 'organization_id'],
  });
  const tenantWide = roleRows.some((row) => row.organization_id === null);
  const scoped = [
    ...new Set(
      [
        ...roleRows.map((row) => row.organization_id),
        ...(await grantSchools(prisma, tenantId, actorId)),
      ].filter((id): id is string => !!id),
    ),
  ];
  let organizationId: string | null = null;
  if (
    typeof requestedOrganizationId === 'string' &&
    requestedOrganizationId !== ''
  ) {
    if (!UUID_RE.test(requestedOrganizationId)) {
      throw new DomainException(
        ErrorCode.COUNTRY_PROFILE_SCOPE_REQUIRED,
        'Choose a valid school.',
      );
    }
    if (tenantWide || scoped.includes(requestedOrganizationId))
      organizationId = requestedOrganizationId;
  } else if (!tenantWide && scoped.length === 1) {
    organizationId = scoped[0];
  } else if (roleRows.length > 0 || scoped.length > 0) {
    throw new DomainException(
      ErrorCode.COUNTRY_PROFILE_SCOPE_REQUIRED,
      'Choose the school this applies to.',
    );
  }
  if (organizationId) {
    const school = await prisma.organizations.findFirst({
      where: { id: organizationId, tenant_id: tenantId },
      select: { id: true },
    });
    if (school) return { tenantId, actorId, organizationId };
  }
  logger.warn('country_profile.scope.denied scope_class=school');
  throw new DomainException(
    ErrorCode.COUNTRY_PROFILE_SCOPE_NOT_FOUND,
    'Not found.',
  );
}

/** The named school capability at the resolved school, and nothing else. */
export async function assertCountryProfileCapability(
  prisma: CapabilityHoldingClient,
  principal: CountryProfilePrincipal,
  capability: string,
): Promise<void> {
  const held = await holdsCapability(
    principal.tenantId,
    principal.organizationId,
    capability,
    principal.actorId,
    new Date(),
    prisma,
    principal.secondFactorProven === true,
  );
  if (!held) {
    logger.warn(
      `country_profile.capability.denied operation=${capability} scope_class=school`,
    );
    throw new DomainException(
      ErrorCode.COUNTRY_PROFILE_CAPABILITY_REQUIRED,
      'You do not have permission to do this.',
    );
  }
}

/**
 * Platform operator = the signed roster names the person for the catalogue duty
 * and they hold a live platform_operator grant. A role label is never read.
 */
export async function isCatalogueOperator(
  sources: Pick<AuthoritySourceResolver, 'decide'>,
  actorId: string,
): Promise<boolean> {
  const decision = await sources.decide({
    capability: COUNTRY_PROFILE_CAPABILITIES.CATALOGUE_PUBLISH,
    personId: actorId,
  });
  return decision.granted;
}

type CatalogueRow = country_profile_versions;

export function toSummary(row: CatalogueRow) {
  return {
    country_code: row.country_code,
    version: row.version,
    status: row.status as (typeof COUNTRY_PROFILE_STATUSES)[number],
    locales: row.locales,
    currencies: row.currencies,
    evidenced_at: row.evidenced_at ? row.evidenced_at.toISOString() : null,
  };
}

export function toVersion(row: CatalogueRow) {
  return {
    ...toSummary(row),
    institution_types: row.institution_types,
    scripts: row.scripts,
    direction: row.direction,
    timezone_policy: row.timezone_policy as Record<string, unknown>,
    calendar_policy: row.calendar_policy as Record<string, unknown>,
    rules: row.rules as Record<string, unknown>,
    device_envelope_ref: row.device_envelope_ref ?? null,
    evidence_refs: row.evidence_refs as Record<string, string[]>,
  };
}

export function encodeCatalogueCursor(code: string, version: number): string {
  return Buffer.from(JSON.stringify([code, version]), 'utf8').toString(
    'base64url',
  );
}

export function decodeCatalogueCursor(
  cursor: string | undefined,
): [string, number] | null {
  if (!cursor) return null;
  try {
    const parsed: unknown = JSON.parse(
      Buffer.from(cursor, 'base64url').toString('utf8'),
    );
    if (
      Array.isArray(parsed) &&
      parsed.length === 2 &&
      typeof parsed[0] === 'string' &&
      /^[A-Z]{2}$/.test(parsed[0]) &&
      Number.isInteger(parsed[1])
    ) {
      return [parsed[0], parsed[1] as number];
    }
  } catch {
    // fall through: a malformed cursor is a client error, not page one
  }
  throw new DomainException(
    ErrorCode.VALIDATION_FIELD_INVALID,
    'The page cursor is not valid.',
  );
}

/** Keyset page over (country_code, version); EVIDENCED only unless operator. */
export async function listCatalogue(
  prisma: Pick<PrismaService, 'country_profile_versions'>,
  query: { limit?: number; after?: string; country_code?: string },
  operator: boolean,
) {
  const limit = Math.min(Math.max(query.limit ?? 25, 1), 100);
  const cursor = decodeCatalogueCursor(query.after);
  const rows = await prisma.country_profile_versions.findMany({
    where: {
      ...(operator ? {} : { status: 'EVIDENCED' }),
      ...(query.country_code ? { country_code: query.country_code } : {}),
      ...(cursor
        ? {
            OR: [
              { country_code: { gt: cursor[0] } },
              { country_code: cursor[0], version: { gt: cursor[1] } },
            ],
          }
        : {}),
    },
    orderBy: [{ country_code: 'asc' }, { version: 'asc' }],
    take: limit + 1,
  });
  const page = rows.slice(0, limit);
  const last = page[page.length - 1];
  return {
    items: page.map(toSummary),
    pagination: 'LIVE_KEYSET' as const,
    next_cursor:
      rows.length > limit && last
        ? encodeCatalogueCursor(last.country_code, last.version)
        : null,
  };
}

/** Detail: non-operators see EVIDENCED and RETIRED (history), never PROPOSAL. */
export async function findCatalogueVersion(
  prisma: Pick<PrismaService, 'country_profile_versions'>,
  code: string,
  version: number,
  operator: boolean,
): Promise<CatalogueRow> {
  const row = await prisma.country_profile_versions.findUnique({
    where: { country_code_version: { country_code: code, version } },
  });
  if (!row || (!operator && row.status === 'PROPOSAL')) {
    throw new DomainException(
      ErrorCode.COUNTRY_PROFILE_NOT_FOUND,
      'Country profile not found.',
    );
  }
  return row;
}

type SelectionRow = tenant_country_profile_selections;

export function toSelection(row: SelectionRow) {
  return {
    id: row.id,
    organization_id: row.organization_id,
    country_code: row.country_code,
    version: row.version,
    effective_from: row.effective_from.toISOString(),
    selected_by: row.selected_by,
    intent_id: row.intent_id,
  };
}

type SelectionReader = Pick<
  Prisma.TransactionClient,
  'tenant_country_profile_selections'
>;

export function findCurrentSelection(
  db: SelectionReader,
  tenantId: string,
  organizationId: string,
): Promise<SelectionRow | null> {
  return db.tenant_country_profile_selections.findFirst({
    where: {
      tenant_id: tenantId,
      organization_id: organizationId,
      effective_from: { lte: new Date() },
    },
    orderBy: { effective_from: 'desc' },
  });
}

/** Rules of the caller's selected, still-EVIDENCED profile version (fail closed). */
export async function loadSelectedRuleSet(
  prisma: Pick<
    PrismaService,
    'tenant_country_profile_selections' | 'country_profile_versions'
  >,
  principal: CountryProfilePrincipal,
): Promise<{ ruleSet: LocaleRuleSet; country_code: string; version: number }> {
  const selection = await findCurrentSelection(
    prisma,
    principal.tenantId,
    principal.organizationId,
  );
  if (!selection) {
    throw new DomainException(
      ErrorCode.COUNTRY_PROFILE_NOT_SELECTED,
      'No country profile selected.',
    );
  }
  const profile = await prisma.country_profile_versions.findUnique({
    where: {
      country_code_version: {
        country_code: selection.country_code,
        version: selection.version,
      },
    },
  });
  if (!profile || profile.status !== 'EVIDENCED') {
    throw new DomainException(
      ErrorCode.COUNTRY_PROFILE_NOT_EVIDENCED,
      'The selected country profile is no longer current. Select a current version.',
    );
  }
  const parsed = parseLocaleRuleSet(profile.rules);
  if (!parsed.ruleSet) {
    logger.error(
      `country_profile.ruleset.invalid profile=${profile.country_code}:${profile.version}`,
    );
    throw new DomainException(
      ErrorCode.COUNTRY_PROFILE_RULESET_INVALID,
      'This country profile cannot validate right now.',
      { reasons: parsed.reasons },
    );
  }
  return {
    ruleSet: parsed.ruleSet,
    country_code: profile.country_code,
    version: profile.version,
  };
}

/**
 * PUT /settings/country-profile. Serialized on (tenant, school); same intent_id
 * returns the stored selection; stale base answers 409; the audit fact
 * `country_profile.selected` commits in the same transaction.
 */
export function selectCountryProfile(
  prisma: PrismaService,
  principal: CountryProfilePrincipal,
  dto: CountryProfileSelectDto,
) {
  const { tenantId, organizationId, actorId } = principal;
  return withNaturalKeyLock(
    prisma,
    'country_profile_selection',
    [tenantId, organizationId],
    async (tx) => {
      const replay = await tx.tenant_country_profile_selections.findFirst({
        where: {
          tenant_id: tenantId,
          organization_id: organizationId,
          intent_id: dto.intent_id,
        },
      });
      if (replay) {
        if (
          replay.country_code !== dto.country_code ||
          replay.version !== dto.version
        ) {
          throw new DomainException(
            ErrorCode.COUNTRY_PROFILE_INTENT_CONFLICT,
            'This request id was already used for a different selection.',
          );
        }
        return toSelection(replay);
      }
      const profile = await tx.country_profile_versions.findUnique({
        where: {
          country_code_version: {
            country_code: dto.country_code,
            version: dto.version,
          },
        },
      });
      if (!profile || profile.status === 'PROPOSAL') {
        throw new DomainException(
          ErrorCode.COUNTRY_PROFILE_NOT_FOUND,
          'Country profile not found.',
        );
      }
      if (profile.status !== 'EVIDENCED') {
        throw new DomainException(
          ErrorCode.COUNTRY_PROFILE_NOT_EVIDENCED,
          'Only an evidenced country profile can be selected.',
        );
      }
      const current = await findCurrentSelection(tx, tenantId, organizationId);
      if ((current?.id ?? null) !== (dto.base_version ?? null)) {
        throw new DomainException(
          ErrorCode.COUNTRY_PROFILE_STALE_BASE,
          'Someone changed this; review.',
        );
      }
      const created = await tx.tenant_country_profile_selections.create({
        data: {
          tenant_id: tenantId,
          organization_id: organizationId,
          country_code: dto.country_code,
          version: dto.version,
          selected_by: actorId,
          intent_id: dto.intent_id,
        },
      });
      await tx.audit_logs.create({
        data: {
          tenant_id: tenantId,
          user_id: actorId,
          school_id: organizationId,
          action: 'country_profile.selected',
          resource_type: 'tenant_country_profile_selection',
          resource_id: created.id,
          status: 'success',
          changes: {
            country_code: dto.country_code,
            version: dto.version,
            previous: current
              ? { country_code: current.country_code, version: current.version }
              : null,
          },
        },
      });
      return toSelection(created);
    },
  );
}

type LabelRow = tenant_label_sets;

export function toLabelSet(row: LabelRow) {
  return {
    id: row.id,
    organization_id: row.organization_id,
    label_set: row.label_set,
    values: Array.isArray(row.values) ? (row.values as string[]) : [],
    purpose_ref: row.purpose_ref,
    version: row.version,
    intent_id: row.intent_id,
  };
}

/**
 * PUT /settings/locale/labels (FR-005). Purpose required; "not recorded" always
 * offered; a new version per change; audit `locale.label_set.updated` in the
 * same transaction. Label VALUES are configuration consumed by forms only —
 * authorization and ranking code never read them.
 */
export function updateLabelSet(
  prisma: PrismaService,
  principal: CountryProfilePrincipal,
  offered: LocaleRuleSet['label_sets'],
  dto: CountryProfileUpdateLabelSetDto,
) {
  const reasons = validateLabelSet(dto, offered);
  if (reasons.length > 0) {
    throw new DomainException(
      ErrorCode.LOCALE_LABEL_SET_INVALID,
      'Say why this information is needed. If there is no reason, leave it out.',
      { reasons },
    );
  }
  const { tenantId, organizationId, actorId } = principal;
  return withNaturalKeyLock(
    prisma,
    'tenant_label_set',
    [tenantId, organizationId, dto.label_set],
    async (tx) => {
      const replay = await tx.tenant_label_sets.findFirst({
        where: {
          tenant_id: tenantId,
          organization_id: organizationId,
          intent_id: dto.intent_id,
        },
      });
      if (replay) {
        if (
          replay.label_set !== dto.label_set ||
          stableJson(replay.values) !== stableJson(dto.values) ||
          replay.purpose_ref !== dto.purpose_ref
        ) {
          throw new DomainException(
            ErrorCode.COUNTRY_PROFILE_INTENT_CONFLICT,
            'This request id was already used for a different change.',
          );
        }
        return toLabelSet(replay);
      }
      const current = await tx.tenant_label_sets.findFirst({
        where: {
          tenant_id: tenantId,
          organization_id: organizationId,
          label_set: dto.label_set,
        },
        orderBy: { version: 'desc' },
      });
      if ((current?.version ?? null) !== (dto.base_version ?? null)) {
        throw new DomainException(
          ErrorCode.LOCALE_LABEL_SET_STALE_BASE,
          'Someone changed this; review.',
        );
      }
      const created = await tx.tenant_label_sets.create({
        data: {
          tenant_id: tenantId,
          organization_id: organizationId,
          label_set: dto.label_set,
          values: dto.values,
          purpose_ref: dto.purpose_ref,
          version: (current?.version ?? 0) + 1,
          intent_id: dto.intent_id,
          updated_by: actorId,
        },
      });
      await tx.audit_logs.create({
        data: {
          tenant_id: tenantId,
          user_id: actorId,
          school_id: organizationId,
          action: 'locale.label_set.updated',
          resource_type: 'tenant_label_set',
          resource_id: created.id,
          status: 'success',
          changes: {
            label_set: dto.label_set,
            version: created.version,
            purpose_ref: dto.purpose_ref,
            value_count: dto.values.length,
          },
        },
      });
      return toLabelSet(created);
    },
  );
}

/** Deterministic JSON for content comparison (key order independent). */
export function stableJson(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(stableJson).join(',')}]`;
  if (value !== null && typeof value === 'object') {
    const entries = Object.entries(value as Record<string, unknown>)
      .filter(([, v]) => v !== undefined)
      .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
    return `{${entries.map(([k, v]) => `${JSON.stringify(k)}:${stableJson(v)}`).join(',')}}`;
  }
  return JSON.stringify(value ?? null);
}

/** Refusals checked before any write; ENABLED is never a catalogue status. */
export function catalogueUpsertRefusals(
  code: string,
  dto: CountryProfileUpsertDto,
): string[] {
  const reasons: string[] = [];
  if (!(COUNTRY_PROFILE_STATUSES as readonly string[]).includes(dto.status)) {
    reasons.push(
      dto.status === 'ENABLED'
        ? 'STATUS_ENABLED_IS_NOT_A_CATALOGUE_STATE'
        : 'STATUS_UNKNOWN',
    );
  }
  if (dto.status !== 'PROPOSAL' && !hasAnyEvidenceRef(dto.evidence_refs)) {
    reasons.push('EVIDENCE_REFS_REQUIRED');
  }
  reasons.push(...parseLocaleRuleSet(dto.rules).reasons);
  const verdict = validateCountryProfileVersion(toValidatorRecord(code, dto));
  if (!verdict.valid) reasons.push(...verdict.reasons.map(String));
  return [...new Set(reasons)];
}

function hasAnyEvidenceRef(refs: unknown): boolean {
  if (refs === null || typeof refs !== 'object' || Array.isArray(refs))
    return false;
  return Object.values(refs).some(
    (list) => Array.isArray(list) && list.length > 0,
  );
}

/**
 * Projects the upsert body onto group g1's CountryProfileVersionRecord shape
 * (profile-proposal.validator.ts): rule sets as separate fields, label sets as
 * a record. `rules` stays the single stored jsonb extension.
 */
export function toValidatorRecord(code: string, dto: CountryProfileUpsertDto) {
  const rules = dto.rules ?? {};
  const labelSets = rules.label_sets;
  return {
    country_code: code,
    version: dto.version,
    status: dto.status,
    institution_types: dto.institution_types,
    locales: dto.locales,
    scripts: dto.scripts,
    direction: dto.direction,
    timezone_policy: dto.timezone_policy,
    calendar_policy: dto.calendar_policy,
    phone_rules: rules.phone,
    address_rules: rules.address,
    name_rules: rules.name,
    label_sets: Array.isArray(labelSets) ? { offered: labelSets } : labelSets,
    currencies: dto.currencies,
    device_envelope_ref: dto.device_envelope_ref ?? null,
    evidence_refs: dto.evidence_refs,
  };
}

function catalogueContent(code: string, dto: CountryProfileUpsertDto) {
  return {
    country_code: code,
    version: dto.version,
    institution_types: dto.institution_types,
    locales: dto.locales,
    scripts: dto.scripts,
    direction: dto.direction,
    timezone_policy: dto.timezone_policy as Prisma.InputJsonValue,
    calendar_policy: dto.calendar_policy as Prisma.InputJsonValue,
    rules: dto.rules as Prisma.InputJsonValue,
    currencies: dto.currencies,
    device_envelope_ref: dto.device_envelope_ref ?? null,
    evidence_refs: dto.evidence_refs as Prisma.InputJsonValue,
  };
}

const CONTENT_KEYS = [
  'institution_types',
  'locales',
  'scripts',
  'direction',
  'timezone_policy',
  'calendar_policy',
  'rules',
  'currencies',
  'device_envelope_ref',
  'evidence_refs',
] as const;

function contentDigest(source: Record<string, unknown>): string {
  return stableJson(
    Object.fromEntries(CONTENT_KEYS.map((key) => [key, source[key] ?? null])),
  );
}

/** True when the request restates the stored content exactly (retire only). */
export function sameContent(
  row: CatalogueRow,
  code: string,
  dto: CountryProfileUpsertDto,
): boolean {
  return (
    contentDigest(toVersion(row)) === contentDigest(catalogueContent(code, dto))
  );
}

/**
 * Two operators publish (CTO default 22): EVIDENCED only over a stored
 * PROPOSAL, restated exactly, by an operator who never wrote that proposal.
 * Runs under the version's lock, so the proposal cannot change underneath.
 */
async function assertSecondPublisher(
  tx: Prisma.TransactionClient,
  existing: CatalogueRow | null,
  actorId: string,
  code: string,
  dto: CountryProfileUpsertDto,
): Promise<void> {
  const authored =
    existing &&
    (existing.created_by_operator === actorId ||
      (await tx.country_profile_catalogue_events.findFirst({
        where: {
          country_code: code,
          version: dto.version,
          event: 'country_profile.version.proposed',
          actor_user_id: actorId,
        },
        select: { id: true },
      })) !== null);
  if (!existing || authored) {
    throw new DomainException(
      ErrorCode.COUNTRY_PROFILE_CAPABILITY_REQUIRED,
      'Another operator must publish a proposal you did not write.',
    );
  }
  if (!sameContent(existing, code, dto)) {
    throw new DomainException(
      ErrorCode.COUNTRY_PROFILE_STALE_BASE,
      'Someone changed this; review.',
    );
  }
  // The validator already refused a claim with no reference at all.
  const blockers = (await publicationBlockers(tx, existing)).filter(
    (b) => b.problem === 'NOT_VERIFIED',
  );
  if (blockers.length > 0) {
    throw new DomainException(
      ErrorCode.COUNTRY_PROFILE_INVALID,
      'Every claim needs a verified evidence record before publication.',
      { reasons: blockers.map((b) => `${b.problem}:${b.claim}`) },
    );
  }
}

/**
 * PUT /platform/country-profiles/:code. A PROPOSAL may be revised, or published
 * as EVIDENCED by a second operator; an EVIDENCED version may only be RETIRED with identical content;
 * RETIRED is terminal. Each change appends a catalogue event in the same
 * transaction (country_profile.version.published / .proposed / .retired).
 */
export function upsertCatalogueVersion(
  prisma: PrismaService,
  actorId: string,
  code: string,
  dto: CountryProfileUpsertDto,
  /** The writer's authority, read again once the lock is held. */
  recheck?: (tx: Prisma.TransactionClient) => Promise<void>,
) {
  const reasons = catalogueUpsertRefusals(code, dto);
  if (reasons.length > 0) {
    throw new DomainException(
      ErrorCode.COUNTRY_PROFILE_INVALID,
      'This country profile version is not complete.',
      { reasons },
    );
  }
  return withNaturalKeyLock(
    prisma,
    'country_profile_version',
    [code, dto.version],
    async (tx) => {
      await recheck?.(tx);
      const key = {
        country_code_version: { country_code: code, version: dto.version },
      };
      const replay = await tx.country_profile_catalogue_events.findUnique({
        where: { intent_id: dto.intent_id },
      });
      if (replay) {
        const row = await tx.country_profile_versions.findUnique({
          where: key,
        });
        if (
          replay.country_code !== code ||
          replay.version !== dto.version ||
          replay.to_status !== dto.status ||
          replay.actor_user_id !== actorId ||
          !row ||
          !sameContent(row, code, dto)
        ) {
          throw new DomainException(
            ErrorCode.COUNTRY_PROFILE_INTENT_CONFLICT,
            'This request id was already used for a different change.',
          );
        }
        return toVersion(row);
      }
      const existing = await tx.country_profile_versions.findUnique({
        where: key,
      });
      if (
        dto.status === 'EVIDENCED' &&
        (!existing || existing.status === 'PROPOSAL')
      ) {
        await assertSecondPublisher(tx, existing, actorId, code, dto);
      }
      const now = new Date();
      let row: CatalogueRow;
      if (!existing) {
        if (dto.status === 'RETIRED') {
          throw new DomainException(
            ErrorCode.COUNTRY_PROFILE_INVALID,
            'A new version cannot start retired.',
            { reasons: ['STATUS_RETIRED_ON_CREATE'] },
          );
        }
        row = await tx.country_profile_versions.create({
          data: {
            ...catalogueContent(code, dto),
            status: dto.status,
            created_by_operator: actorId,
            evidenced_at: dto.status === 'EVIDENCED' ? now : null,
          },
        });
      } else if (existing.status === 'PROPOSAL') {
        row = await tx.country_profile_versions.update({
          where: key,
          data: {
            ...catalogueContent(code, dto),
            status: dto.status,
            updated_at: now,
            evidenced_at: dto.status === 'EVIDENCED' ? now : null,
            retired_at: dto.status === 'RETIRED' ? now : null,
          },
        });
      } else if (
        existing.status === 'EVIDENCED' &&
        dto.status === 'RETIRED' &&
        sameContent(existing, code, dto)
      ) {
        row = await tx.country_profile_versions.update({
          where: key,
          data: { status: 'RETIRED', retired_at: now, updated_at: now },
        });
      } else {
        throw new DomainException(
          ErrorCode.COUNTRY_PROFILE_IMMUTABLE,
          'This version is fixed. Publish a new version instead.',
        );
      }
      await tx.country_profile_catalogue_events.create({
        data: {
          country_code: code,
          version: dto.version,
          event:
            dto.status === 'EVIDENCED'
              ? 'country_profile.version.published'
              : dto.status === 'RETIRED'
                ? 'country_profile.version.retired'
                : 'country_profile.version.proposed',
          from_status: existing?.status ?? null,
          to_status: dto.status,
          actor_user_id: actorId,
          intent_id: dto.intent_id,
          evidence_refs: dto.evidence_refs,
        },
      });
      return toVersion(row);
    },
  );
}
