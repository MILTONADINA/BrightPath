/**
 * Feature 30 FR-101: exact platform routes decided on the platform operator
 * identity (the installed roster and a live operator grant). Exact bindings
 * only, never a scope or class wildcard. The handler still decides the
 * capability, the second factor and that a publisher is not the drafter.
 */
import type { ModuleRef } from '@nestjs/core';
import { readSnapshot } from '../auth-ceremonies/authorization-snapshot.helper';
import { AuthoritySourceResolver } from '../auth/role-grants/authority-source.resolver';
import { holdsLivePlatformOperator } from '../auth/role-grants/role-grant.resolver';
import { deriveCredentialChannel } from '../auth/web-credentials/credential-channel';
import type { CatalogueEntry } from '../common/release-operation-catalogue.helper';
import { requestGrantPrincipalId } from '../common/request-identity';
import type { PrismaService } from '../prisma/prisma.service';
import type { ExecutionBoundaryDefinition } from './release-authority-execution-boundary.helper';

/** Whether this person is a platform operator now; `records` on a write. */
export type PlatformOperatorIdentity = (
  personId: string,
  records: boolean,
) => Promise<boolean>;

const PRICING = '/api/v1/platform/pricing';
const VARIANTS = '/api/v1/platform/institution-schema-variants';
const POLICIES = '/api/v1/platform/subscription-policies';
const SOURCES = '/api/v1/platform/provider-contracts/sources';
const VERSION = `${SOURCES}/:sourceRef/versions/:sourceVersion`;

/** The five lifecycle operations of one feature 33 security configuration. */
function configuration(id: string, path: string): Record<string, string> {
  const base = `/api/v1/platform/${path}`;
  return {
    [`${id}.draft.create`]: `POST ${base}/drafts`,
    [`${id}.publish`]: `POST ${base}/drafts/:draftId/publish`,
    [`${id}.draft.read`]: `GET ${base}/drafts`,
    [`${id}.version.read`]: `GET ${base}/versions`,
    [`${id}.in_force.read`]: `GET ${base}/in-force`,
  };
}

const BINDINGS: Readonly<Record<string, string>> = Object.freeze({
  'platform.pricing.version.list': `GET ${PRICING}/versions`,
  'platform.pricing.version.in_force_read': `GET ${PRICING}/versions/in-force`,
  'platform.pricing.version.draft': `POST ${PRICING}/versions`,
  'platform.pricing.version.approve': `POST ${PRICING}/versions/:draftId/approve`,
  'platform.pricing.school_offer.draft': `POST ${PRICING}/schools/:schoolId/offers`,
  'platform.pricing.school_offer.approve': `POST ${PRICING}/school-offers/:offerId/approve`,
  'locale.schema_variant.draft': `POST ${VARIANTS}/drafts`,
  'locale.schema_variant.publish': `POST ${VARIANTS}/drafts/:id/publish`,
  'locale.schema_variant.draft_list': `GET ${VARIANTS}/drafts`,
  'locale.schema_variant.publication_list': `GET ${VARIANTS}`,
  'platform.subscription_policy.version.list': `GET ${POLICIES}`,
  'platform.subscription_policy.draft.list': `GET ${POLICIES}/drafts`,
  'platform.subscription_policy.draft.create': `POST ${POLICIES}/drafts`,
  'platform.subscription_policy.draft.publish': `POST ${POLICIES}/drafts/:draftId/publication`,
  'platform.provider_contract.source.stage': `POST ${SOURCES}`,
  'platform.provider_contract.source.read': `GET ${VERSION}`,
  'platform.provider_contract.source.decide': `POST ${VERSION}/decisions`,
  'platform.provider_contract.source.publish': `POST ${VERSION}/publications`,
  ...configuration('platform.security_profile', 'security-profiles'),
  ...configuration('platform.redirect_allowlist', 'redirect-allowlist'),
});

export function platformOperatorEntry(entry: CatalogueEntry): boolean {
  return (
    BINDINGS[entry.catalogue_operation_id] === entry.binding &&
    entry.operation_class === 'BUSINESS_HTTP' &&
    entry.scope_kind === 'PUBLICATION' &&
    entry.authentication_class === 'CONTROL_PLANE' &&
    entry.deny_only !== true
  );
}

/** The running application's identity check; any failure to read refuses. */
export function platformOperatorIdentity(
  modules: ModuleRef,
  prisma: PrismaService,
): PlatformOperatorIdentity {
  return async (personId, records) => {
    if (!(await holdsLivePlatformOperator(prisma, personId))) return false;
    return modules
      .get(AuthoritySourceResolver, { strict: false })
      .isRosteredOperator(personId, records);
  };
}

/**
 * Publication selects the installed deployment. A tenant or school principal,
 * a support session, a native channel, no identity check and a person the
 * check does not admit each resolve nothing, so the gate refuses.
 */
export function platformOperatorDefinition(
  entry: CatalogueEntry,
  dependencies: readonly string[],
  publicationKey: string,
  identity: PlatformOperatorIdentity | null,
): ExecutionBoundaryDefinition {
  return {
    operation_id: `backend:${entry.binding}`,
    kind: 'HTTP',
    scope_kind: 'PUBLICATION',
    authentication: 'USER',
    dependencies,
    resolve: async (input: object) => {
      const principal = readSnapshot(input);
      if (
        !identity ||
        !principal?.userActive ||
        principal.revoked ||
        principal.tenantId !== null ||
        principal.leafSchoolId !== null ||
        deriveCredentialChannel(input) !== 'BFF_SESSION'
      )
        return null;
      const request = input as Parameters<typeof requestGrantPrincipalId>[0];
      if (requestGrantPrincipalId(request) !== principal.subjectId) return null;
      const method = String((input as { method?: unknown }).method);
      const records = !['GET', 'HEAD'].includes(method.toUpperCase());
      if (!(await identity(principal.subjectId, records))) return null;
      return {
        scope: { kind: 'PUBLICATION', publication_id: publicationKey },
        surface_channel: { surface: 'PORTAL', channel: 'web-production' },
        authentication: 'USER',
        checks: 'PERMITTED',
      };
    },
  };
}
