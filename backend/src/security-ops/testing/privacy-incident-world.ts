import { randomUUID } from 'node:crypto';
import {
  PrivacyIncidentCapabilitySource,
  SecurityOperationsIncidentsHelper,
} from '../security-operations-incidents.helper';
import { createPrivacyIncidentPrismaFake } from './privacy-incident-prisma.fake';
import {
  TRACKED_ITEMS,
  type IncidentState,
} from '../../common/graph-security-operations-incidents-policy-helper';

export const AUTHORITY = '11111111-1111-4111-8111-111111111111';
export const HANDLER = '22222222-2222-4222-8222-222222222222';
export const STRANGER = '33333333-3333-4333-8333-333333333333';
export const ISSUER = '44444444-4444-4444-8444-444444444444';
export const NOW = new Date('2026-11-10T12:00:00.000Z');

/**
 * A register world for the feature 81 specs: the platform authority holds
 * the (normally deny-by-default) report/grant/decision capabilities, the
 * handler holds a live view+handle grant, the stranger holds nothing.
 */
export async function privacyIncidentWorld(
  options: { capabilities?: boolean } = {},
) {
  const prisma = createPrivacyIncidentPrismaFake();
  const caps = {
    has: (actor: string) =>
      options.capabilities !== false && actor === AUTHORITY,
  } as unknown as PrivacyIncidentCapabilitySource;
  const helper = new SecurityOperationsIncidentsHelper(prisma as never, caps);
  const reported = await helper.report(
    AUTHORITY,
    { intent_id: randomUUID(), summary: 'Suspected disclosure ref INC-1' },
    'report-1',
  );
  await helper.issueGrant(
    AUTHORITY,
    reported.id,
    {
      intent_id: randomUUID(),
      grantee_id: HANDLER,
      purposes: ['VIEW_INCIDENT', 'HANDLE_INCIDENT'],
      expires_at: new Date(NOW.getTime() + 8 * 3600_000).toISOString(),
      reason: 'assigned handler',
    },
    'grant-1',
    NOW,
  );
  // The authority also handles this incident through its own grant, issued
  // by a separate platform principal (a grant is never self-issued).
  prisma.privacy_incident_access_grants.rows.push({
    id: randomUUID(),
    intent_id: randomUUID(),
    incident_id: reported.id,
    grantee_id: AUTHORITY,
    granted_by: ISSUER,
    purposes: ['VIEW_INCIDENT', 'HANDLE_INCIDENT'],
    content_tenant_id: null,
    content_organization_id: null,
    reason: 'authority decision recorder',
    expires_at: new Date(NOW.getTime() + 8 * 3600_000),
    revoked_at: null,
    created_at: NOW,
  });
  let version = 1;
  let n = 0;
  const step = async (
    to: IncidentState,
    extra: Record<string, unknown> = {},
  ) => {
    const v = await helper.transition(
      HANDLER,
      reported.id,
      { intent_id: randomUUID(), to, baseVersion: version, ...extra },
      `t-${++n}`,
      NOW,
    );
    version = v.version;
    return v;
  };
  const sync = (v: { version: number }) => {
    version = v.version;
    return v;
  };
  /** Walks to CORRECTION with every item resolved except `leave`. */
  const toCorrection = async (leave: readonly string[] = []) => {
    await step('TRIAGE');
    await step('CONTAINMENT');
    await step('EVIDENCE');
    await step('ASSESSMENT', { evidence_digest: 'sha256:evidence' });
    await step('NOTIFICATION_DECISION');
    sync(
      await helper.recordDecision(
        AUTHORITY,
        reported.id,
        {
          intent_id: randomUUID(),
          authority_ref: 'authority://competent',
          jurisdiction_profile_version: 'counsel-profile-1',
          decision: 'NO_NOTIFICATION_REQUIRED',
          recipients: [],
          baseVersion: version,
        },
        `decision-${++n}`,
        NOW,
      ),
    );
    for (const item of TRACKED_ITEMS.filter((i) => !leave.includes(i))) {
      sync(
        await helper.setItem(
          HANDLER,
          reported.id,
          {
            intent_id: randomUUID(),
            item,
            status: 'RESOLVED',
            baseVersion: version,
          },
          `item-${++n}`,
          NOW,
        ),
      );
    }
    await step('RECOVERY');
    return step('CORRECTION');
  };
  return {
    prisma,
    helper,
    id: reported.id,
    step,
    sync,
    toCorrection,
    version: () => version,
  };
}
