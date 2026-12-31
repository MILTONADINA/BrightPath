/**
 * FR-014 (BP-ICT-SUPPORT-AUTHORITY-AC-001): ICT support resolves incidents
 * without acquiring secret or release authority. Grants are deny-by-default
 * (OWNER-GRANT-001 undecided); no role label, rank or wildcard grants anything.
 */
import {
  ALL_ICT_CAPABILITIES,
  DENY_ALL_ICT_GRANT_SOURCE,
  ICT_CAPABILITY as C,
  ICT_GRANT_SOURCE,
  OWNER_GRANT_001_DECIDED,
  resolveIctCapabilityScope,
} from '../../common/capabilities/ict-support.capabilities';
import { ItSupportModule } from '../it-support.module';
import { StoredIctGrantSource } from './stored-ict-grant-source';

describe('feature 20 BP-ICT-SUPPORT-AUTHORITY-001 FR-014 deny-by-default ICT authority', () => {
  it('OWNER-GRANT-001 is undecided and the shipped grant source returns nothing', async () => {
    expect(OWNER_GRANT_001_DECIDED).toBe(false);
    await expect(
      DENY_ALL_ICT_GRANT_SOURCE.listGrants('t', 'u'),
    ).resolves.toEqual([]);
  });

  // Feature 30 FR-073: the ticket desk reads stored named grants; with none
  // stored it grants nothing, so the authority stays deny-by-default.
  it('the module binds the stored named grant source, never a role source', () => {
    const providers = Reflect.getMetadata(
      'providers',
      ItSupportModule,
    ) as Array<{ provide?: unknown; useClass?: unknown }>;
    expect(
      providers.find((p) => p && p.provide === ICT_GRANT_SOURCE)?.useClass,
    ).toBe(StoredIctGrantSource);
  });

  it.each([
    ['TECHNICIAN'],
    ['technician'],
    ['ADMIN'],
    ['PRINCIPAL'],
    ['super_admin'],
    ['*'],
    ['ict.*'],
    ['ict.ticket.*'],
    ['rank:9'],
  ])('role label or wildcard %s grants no ICT capability', (label) => {
    expect(Array.from(ALL_ICT_CAPABILITIES).length).toBeGreaterThan(0);
    for (const cap of ALL_ICT_CAPABILITIES) {
      const scope = resolveIctCapabilityScope(
        [{ capability: label, organization_id: 'leaf', tenant_wide: true }],
        cap,
      );
      expect(scope).toMatchObject({ tenantWide: false, organizationIds: [] });
    }
  });

  it('a NULL organization is never a wildcard; tenant-wide needs the explicit flag', () => {
    expect(
      resolveIctCapabilityScope(
        [{ capability: C.TICKET_READ, organization_id: null }],
        C.TICKET_READ,
      ).tenantWide,
    ).toBe(false);
    expect(
      resolveIctCapabilityScope(
        [
          {
            capability: C.TICKET_READ,
            organization_id: null,
            tenant_wide: true,
          },
        ],
        C.TICKET_READ,
      ).tenantWide,
    ).toBe(true);
  });

  it('an exact per-leaf grant covers only that leaf', () => {
    const scope = resolveIctCapabilityScope(
      [{ capability: C.TICKET_CLOSE, organization_id: 'S1' }],
      C.TICKET_CLOSE,
    );
    expect(scope).toEqual({
      capability: C.TICKET_CLOSE,
      tenantWide: false,
      organizationIds: ['S1'],
    });
  });
});
