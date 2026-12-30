import { Prisma } from '@prisma/client';
import type {
  PublicationScope,
  PublicationTx,
  ReviewedPublication,
} from './catalogue-publication.types';
import { refusePublication } from './catalogue-publication-validation.helper';

/** A mapping's subject is a student or staff record of the publishing school,
 * the two record kinds an exchange submits. Another school's id and an unknown
 * id answer alike. No foreign key covers `internal_id`. */
async function requireSchoolSubject(
  tx: PublicationTx,
  scope: PublicationScope,
  internalId: string,
): Promise<void> {
  const found = await tx.$queryRaw<{ id: string }[]>(Prisma.sql`
    SELECT id FROM public.students WHERE id = ${internalId}::uuid
      AND tenant_id = ${scope.tenantId}::uuid AND organization_id = ${scope.organizationId}::uuid
    UNION ALL
    SELECT id FROM public.staff WHERE id = ${internalId}::uuid
      AND tenant_id = ${scope.tenantId}::uuid AND organization_id = ${scope.organizationId}::uuid`);
  if (found.length === 0)
    refusePublication('CATALOGUE_INTERNAL_RECORD_REQUIRED');
}

/** Only INSERTs. Existing identities are never reconciled, relabelled or enabled. */
export async function insertCatalogueProjection(
  tx: PublicationTx,
  s: ReviewedPublication,
): Promise<string> {
  const p = s.projection;
  switch (p.family) {
    case 'plan_entitlements': {
      const existing = await tx.$queryRaw<{ present: boolean }[]>(Prisma.sql`
        SELECT EXISTS(SELECT 1 FROM public.plan_entitlements WHERE plan_tier = ${p.planTier}) AS present`);
      if (existing[0].present)
        refusePublication('CATALOGUE_EXISTING_ROWS_REQUIRE_OWNER');
      for (const row of p.rows)
        await tx.$executeRaw(Prisma.sql`
        INSERT INTO public.plan_entitlements(plan_tier, feature_key, is_enabled, limit_value, description)
        VALUES (${p.planTier}, ${row.featureKey}, ${row.enabled}, ${row.limit}, ${row.description})`);
      return `plan_entitlements:${p.planTier}`;
    }
    case 'entitlement_operation_maps': {
      const existing = await tx.$queryRaw<{ present: boolean }[]>(Prisma.sql`
        SELECT EXISTS(SELECT 1 FROM public.entitlement_operation_maps WHERE map_version = ${p.mapVersion}) AS present`);
      if (existing[0].present)
        refusePublication('CATALOGUE_EXISTING_ROWS_REQUIRE_OWNER');
      for (const row of p.rows)
        await tx.$executeRaw(Prisma.sql`
        INSERT INTO public.entitlement_operation_maps(map_version, entitlement_key, operation_id, state, source_ref, approved_by, approved_at)
        VALUES (${p.mapVersion}, ${row.entitlementKey}, ${row.operationId}, 'approved', ${s.sourceRef}, ${s.reviewerId}::uuid, ${s.reviewedAt})`);
      return `entitlement_operation_maps:${p.mapVersion}`;
    }
    case 'provider_operation_contracts':
      await tx.$executeRaw(Prisma.sql`
        INSERT INTO public.provider_operation_contracts(provider_operation, contract_version, callback_class, algorithm, replay_window_seconds, payload_max_bytes, enabled)
        VALUES (${p.providerOperation}, ${p.contractVersion}, ${p.callbackClass}, ${p.algorithm}, ${p.replayWindowSeconds}, ${p.payloadMaxBytes}, false)`);
      return `provider_operation_contracts:${p.providerOperation}:${p.contractVersion}`;
    case 'lms_video_provider_profiles':
      await tx.$executeRaw(Prisma.sql`
        INSERT INTO public.lms_video_provider_profiles(tenant_id, organization_id, operation, profile_version, updated_by, operation_id,
          provider_ref, account_ref, country_code, age_policy_ref, privacy_evidence_ref, accessibility_evidence_ref, custody_ref,
          webhook_reconciliation_ref, outage_ref, residency_retention_ref, cost_owner_ref, kill_switch_ref, kill_switch_tripped)
        VALUES (${p.scope.tenantId}::uuid, ${p.scope.organizationId}::uuid, ${p.operation}, ${p.profileVersion}, ${s.authorId}::uuid,
          'catalogue.video-evidence.publish', ${p.providerRef}, ${p.accountRef}, ${p.countryCode}, ${p.agePolicyRef}, ${p.privacyEvidenceRef},
          ${p.accessibilityEvidenceRef}, ${p.custodyRef}, ${p.webhookReconciliationRef}, ${p.outageRef}, ${p.residencyRetentionRef},
          ${p.costOwnerRef}, ${p.killSwitchRef}, ${p.killSwitchTripped})`);
      return `lms_video_provider_profiles:${p.scope.tenantId}:${p.scope.organizationId}:${p.operation}`;
    case 'exchange_connections':
      await tx.$executeRaw(Prisma.sql`
        INSERT INTO public.exchange_connections(connection, kind, legal_owner, evidence)
        VALUES (${p.connection}, ${p.kind}, ${p.legalOwner}, ${JSON.stringify({
          certification_ref: p.certificationRef,
          schema_authority_ref: p.schemaAuthorityRef,
          correction_contract_ref: p.correctionContractRef,
          disclosure_contract_ref: p.disclosureContractRef,
          ...p.evidence,
        })}::jsonb)`);
      return `exchange_connections:${p.connection}`;
    case 'exchange_schema_versions': {
      // An existing/fixture connection row alone is not an authoritative source binding.
      const connection = await tx.$queryRaw<{ id: string }[]>(Prisma.sql`
        SELECT id FROM public.governed_catalogue_publications
        WHERE id = ${p.connectionPublicationId}::uuid AND family = 'exchange_connections'
          AND catalogue_key = ${p.connection} AND scope_key = 'platform'`);
      if (connection.length !== 1)
        refusePublication('CATALOGUE_CONNECTION_PUBLICATION_REQUIRED');
      await tx.$executeRaw(Prisma.sql`
        INSERT INTO public.exchange_schema_versions(connection, version, effective_from, effective_to, status, legal_owner, certification_status)
        VALUES (${p.connection}, ${p.version}, ${p.effectiveFrom}::date, ${p.effectiveTo}::date, 'draft', ${p.legalOwner}, ${p.certificationStatus})`);
      return `exchange_schema_versions:${p.connection}:${p.version}`;
    }
    case 'identifier_mappings': {
      // As for a schema version: only a governed publication supplies a connection.
      const published = await tx.$queryRaw<{ id: string }[]>(Prisma.sql`
        SELECT id FROM public.governed_catalogue_publications
        WHERE family = 'exchange_connections' AND catalogue_key = ${p.connection}
          AND scope_key = 'platform' LIMIT 1`);
      if (published.length === 0)
        refusePublication('CATALOGUE_CONNECTION_PUBLICATION_REQUIRED');
      await requireSchoolSubject(tx, p.scope, p.internalId);
      // The existing tenant/connection-wide exclusions remain the arbiter, including sibling schools.
      await tx.$executeRaw(Prisma.sql`
        INSERT INTO public.identifier_mappings(tenant_id, organization_id, connection, internal_id, external_id,
          effective_from, effective_to, provenance, version_no, created_by)
        VALUES (${p.scope.tenantId}::uuid, ${p.scope.organizationId}::uuid, ${p.connection}, ${p.internalId}::uuid, ${p.externalId},
          ${p.effectiveFrom}::date, ${p.effectiveTo}::date, ${p.provenance}, ${s.publicationVersion}, ${s.authorId}::uuid)`);
      return `identifier_mappings:${p.connection}:${p.internalId}:${s.publicationVersion}`;
    }
    case 'webhook_event_types':
      await tx.$executeRaw(Prisma.sql`
        INSERT INTO public.webhook_event_types(event_type, schema_version, payload_contract_ref, allowed_fields, data_classes,
          max_payload_bytes, approved_by, approved_at)
        VALUES (${p.eventType}, ${p.schemaVersion}, ${p.payloadContractRef}, ${p.allowedFields}::text[], ${p.dataClasses}::text[],
          ${p.maxPayloadBytes}, ${s.reviewerId}::uuid, ${s.reviewedAt})`);
      return `webhook_event_types:${p.eventType}:${p.schemaVersion}`;
  }
}
