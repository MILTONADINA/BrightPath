import type { PrismaService } from '../../../prisma/prisma.service';
import type { CatalogueEntry } from '../../../common/release-operation-catalogue.helper';
import { roleGrantInvitationPorts } from '../../../auth/role-grants/role-grant-invitation.ports';
import type {
  ExecutionBoundaryDefinition,
  ExecutionIdentity,
} from '../../../release-authority/release-authority-execution-boundary.helper';
import { COMPILED_SYSTEM_EMAIL_BINDINGS, systemEmailSetupBoundary } from './system-email-bindings';
import { tenantAcceptsInvitations } from '../../../identity/identity-invitation-tenant-open.helper';
import { systemEmailConfigurationLimits, type MailEnvironment } from './system-email-transport-configuration.helper';

/** Runtime data is a locator only. Scope/authority are reloaded from durable
 * provenance on every call; no user, tenant, school or grant in input is used. */
function locator(input: object): { issuanceId: string; effectId?: string } | null {
  if (!('kind' in input) || input.kind !== 'system' ||
      !('purpose' in input) || input.purpose !== 'ACCOUNT_SETUP_LINK' ||
      !('issuanceId' in input) || typeof input.issuanceId !== 'string') return null;
  if ('effectId' in input && typeof input.effectId !== 'string') return null;
  return { issuanceId: input.issuanceId,
    ...('effectId' in input && typeof input.effectId === 'string' ? { effectId: input.effectId } : {}) };
}

export function systemEmailExecutionDefinitions(
  db: PrismaService,
  entries: readonly CatalogueEntry[],
  publicationKey: string,
  environment: () => MailEnvironment = () => process.env,
  practice: () => boolean = () => false,
): ReadonlyMap<CallableFunction, ExecutionBoundaryDefinition> {
  const definitions = new Map<CallableFunction, ExecutionBoundaryDefinition>();
  const byId = new Map(entries.map((e) => [e.catalogue_operation_id, e]));
  const ports = roleGrantInvitationPorts(db);
  for (const binding of COMPILED_SYSTEM_EMAIL_BINDINGS) {
    const matches = entries.filter((e) => e.binding === binding.binding);
    if (matches.length !== 1) continue;
    const entry = matches[0];
    const dependencies = entry.dependencies.map((id) => byId.get(id));
    if (dependencies.some((e) => !e)) continue;
    const setup = binding.handler === systemEmailSetupBoundary;
    definitions.set(binding.handler, {
      operation_id: `backend:${binding.binding}`,
      kind: 'CHILD_EFFECT',
      scope_kind: setup ? 'SCHOOL' : 'PUBLICATION',
      authentication: 'MACHINE',
      dependencies: dependencies.flatMap((e) => e ? [`backend:${e.binding}`] : []),
      resolve: async (input): Promise<ExecutionIdentity | null> => {
        let context = setup ? locator(input) : null;
        let retained: { effectId: string; generation: number } | null = null;
        if (!setup) {
          if (!('effectId' in input) || typeof input.effectId !== 'string') return null;
          const effect = await db.system_email_effects.findFirst({
            where: { id: input.effectId, scope_class: 'SYSTEM_IDENTITY_EMAIL',
              purpose: 'ACCOUNT_SETUP_LINK', state: { in: ['RESERVED', 'INDETERMINATE'] } },
          });
          if (!effect) return null;
          const issuance = await db.system_email_issuances.findFirst({
            where: { id: effect.issuance_id, scope_class: 'SYSTEM_IDENTITY_EMAIL', purpose: 'ACCOUNT_SETUP_LINK' },
          });
          if (!issuance) return null;
          context = { issuanceId: issuance.source_id };
          retained = { effectId: effect.id, generation: issuance.generation };
        }
        if (!context) return null;
        const limits = systemEmailConfigurationLimits(environment(), practice());
        if (!limits) return null;
        const now = new Date();
        const row = await db.identity_invitations.findFirst({
          where: { id: context.issuanceId, state: 'pending', purpose: 'staff', expires_at: { gt: now } },
        });
        if (!row || !(await tenantAcceptsInvitations(db, row.tenant_id, now))) return null;
        const leaf = await db.schools.findFirst({
          where: { tenant_id: row.tenant_id, organization_id: row.organization_id },
          select: { organization_id: true },
        });
        if (!leaf || !(await ports.withinInviterCeiling({
          tenantId: row.tenant_id, organizationId: row.organization_id,
          inviterId: row.issued_by, capabilityCeilingRef: row.capability_ceiling_ref,
        }))) return null;
        if (retained && retained.generation !== row.version) return null;
        return {
          authentication: 'MACHINE', checks: 'PERMITTED',
          scope: setup ? { kind: 'SCHOOL', tenant_id: row.tenant_id, leaf_school_id: row.organization_id }
            : { kind: 'PUBLICATION', publication_id: publicationKey },
          surface_channel: { surface: 'PORTAL', channel: 'web-production' },
          intent_id: row.issue_intent_id, effect_id: retained?.effectId ?? row.id,
          policy_limits: limits,
        };
      },
    });
  }
  return definitions;
}
