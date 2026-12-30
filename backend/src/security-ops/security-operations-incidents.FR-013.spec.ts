/*
 * PENDING-MIGRATION-COVERAGE: privacy_incident_events @ 20261110124443_81_privacy_incident_register.sql
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { randomUUID } from 'node:crypto';
import { ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import {
  ENABLED_PRIVACY_INCIDENT_OPERATIONS,
  PrivacyIncidentCapabilitySource,
  PrivacyIncidentProfileGuard,
} from './security-operations-incidents.helper';
import { SECURITY_OPERATIONS_INCIDENTS_CAPABILITIES } from '../common/capabilities/security-operations-incidents.capabilities';
import {
  AUTHORITY,
  HANDLER,
  NOW,
  STRANGER,
  privacyIncidentWorld,
} from './testing/privacy-incident-world';
import { refusalOf } from './testing/privacy-incident-refusal';

const grantBody = (over: Record<string, unknown> = {}) => ({
  intent_id: randomUUID(),
  grantee_id: STRANGER,
  purposes: ['VIEW_INCIDENT'] as (
    'VIEW_INCIDENT' | 'HANDLE_INCIDENT' | 'READ_SCHOOL_CONTENT'
  )[],
  expires_at: new Date(NOW.getTime() + 3600_000).toISOString(),
  reason: 'second responder',
  ...over,
});

describe('FR-013 incident access is least-privilege, time-bounded and audited; release 1 keeps it disabled', () => {
  it('FR-013 every register operation answers RELEASE.OPERATION.DISABLED in release 1', () => {
    expect(ENABLED_PRIVACY_INCIDENT_OPERATIONS.size).toBe(0);
    const guard = new PrivacyIncidentProfileGuard(new Reflector());
    const ctx = {
      getHandler: () => () => undefined,
      getClass: () => class {},
    } as unknown as ExecutionContext;
    try {
      guard.canActivate(ctx);
      throw new Error('expected denial');
    } catch (e) {
      expect((e as { getStatus: () => number }).getStatus()).toBe(404);
      expect(
        (e as { getResponse: () => { code: string } }).getResponse().code,
      ).toBe('RELEASE.OPERATION.DISABLED');
    }
  });

  it('FR-013 no capability is granted by default (OWNER-GRANT-001 open)', () => {
    const source = new PrivacyIncidentCapabilitySource();
    expect(
      Array.from(SECURITY_OPERATIONS_INCIDENTS_CAPABILITIES).length,
    ).toBeGreaterThan(0);
    for (const cap of SECURITY_OPERATIONS_INCIDENTS_CAPABILITIES)
      expect(source.has(AUTHORITY, cap)).toBe(false);
  });

  it('FR-013 a grant without expiry in the future, a self-grant or a caller-selected content scope is refused', async () => {
    const w = await privacyIncidentWorld();
    expect(
      (
        await refusalOf(
          w.helper.issueGrant(
            AUTHORITY,
            w.id,
            grantBody({
              expires_at: new Date(NOW.getTime() - 1).toISOString(),
            }),
            'g-a',
            NOW,
          ),
        )
      ).details?.reason,
    ).toBe('expired');
    expect(
      (
        await refusalOf(
          w.helper.issueGrant(
            AUTHORITY,
            w.id,
            grantBody({ grantee_id: AUTHORITY }),
            'g-b',
            NOW,
          ),
        )
      ).details?.reason,
    ).toBe('self_grant');
    expect(
      (
        await refusalOf(
          w.helper.issueGrant(
            AUTHORITY,
            w.id,
            grantBody({ purposes: ['READ_SCHOOL_CONTENT'] }),
            'g-c',
            NOW,
          ),
        )
      ).details?.reason,
    ).toBe('content_scope_not_derivable');
    expect(
      (
        await refusalOf(
          w.helper.issueGrant(HANDLER, w.id, grantBody(), 'g-d', NOW),
        )
      ).code,
    ).toBe('OPERATION.NOT_PERMITTED');
  });

  it('FR-013 an issued grant is audited and stops working when it expires', async () => {
    const w = await privacyIncidentWorld();
    await w.helper.issueGrant(AUTHORITY, w.id, grantBody(), 'g-1', NOW);
    expect(
      w.prisma.privacy_incident_events.rows.some(
        (e) => e.kind === 'GRANT' && e.idempotency_key === 'g-1',
      ),
    ).toBe(true);
    await expect(w.helper.get(STRANGER, w.id, NOW)).resolves.toMatchObject({
      id: w.id,
    });
    const later = new Date(NOW.getTime() + 2 * 3600_000);
    expect((await refusalOf(w.helper.get(STRANGER, w.id, later))).code).toBe(
      'RESOURCE.NOT_FOUND',
    );
  });

  it('FR-013 a view-only grant cannot advance the incident', async () => {
    const w = await privacyIncidentWorld();
    await w.helper.issueGrant(AUTHORITY, w.id, grantBody(), 'g-2', NOW);
    const r = await refusalOf(
      w.helper.transition(
        STRANGER,
        w.id,
        { intent_id: randomUUID(), to: 'TRIAGE', baseVersion: 1 },
        't',
        NOW,
      ),
    );
    expect(r.code).toBe('RESOURCE.NOT_FOUND');
  });
});

describe('feature 81 incident register is not yet deployed', () => {
  // The tables come from 20261110124443_81_privacy_incident_register.sql; this file's fixtures model them
  // before deployment, so the deployment-catalog gate requires this label.
  const pendingSchema = () =>
    readFileSync(join(__dirname, '../../prisma/schema.prisma'), 'utf8');
  it('declares the Prisma model the pending migration creates [PENDING MIGRATION — NOT DEPLOYED: privacy_incident_events]', () => {
    expect(pendingSchema()).toMatch(/^model privacy_incident_events \{/m);
  });
});
