import { ApplicationIntakeService } from './application-intake.service';
import { IdentityLinkService } from './identity-link.service';
import { IdentityRepairService } from './identity-repair.service';
import { buildAuthorizationSnapshot } from './authorization-snapshot.helper';
import {
  createIdentityDb,
  P1,
  proofProvider,
  REV,
  SCH,
  snapshotFor,
  T1,
} from './identity-ceremony-db.spec-helper';

// FR-001 / BP-BLUEPRINT-0100-001: authentication (a valid provider subject),
// principal binding (live user row) and authorization (exact capability) are
// separate. Runs the real live-source snapshot service and real operations.

const DENIED = { response: { code: 'AUTH.CAPABILITY.DENIED' } };
const build = () => {
  const h = createIdentityDb([
    { id: P1, tenant_id: T1 },
    { id: REV, tenant_id: T1 },
  ]);
  const provider = proofProvider({ okp: 'sub-a' });
  return {
    ...h,
    provider,
    link: new IdentityLinkService(h.prisma, h.authz, provider as never),
    repair: new IdentityRepairService(h.prisma, h.authz),
    intake: new ApplicationIntakeService(h.prisma, h.authz),
  };
};
const app = {
  organization_id: SCH,
  intended_period: '2027-T1',
  applicant_given_name: 'Ama',
  applicant_family_name: 'Mensah',
  applicant_date_of_birth: '2016-03-01',
  contact_email: 'family@example.org',
  intent_id: 'intent-a-0100',
};

describe('BP-BLUEPRINT-0100-001 FR-001', () => {
  it('BP-BLUEPRINT-0100-001 FR-001: a valid active provider subject with no live capability gets no business access on any operation', async () => {
    const h = build();
    // Live snapshot from the real source service: active user + tenant, but the
    // grant source answers nothing (deny-by-default).
    const s = await buildAuthorizationSnapshot(h.authz, {
      subjectId: P1,
      assurance: 'aal2',
      leafSchoolId: SCH,
    });
    expect(s.userActive && s.tenantActive && s.subscriptionActive).toBe(true);
    expect(s.capabilities.size).toBe(0);
    await expect(
      h.link.link(s, {
        provider: 'google',
        proof: 'okp',
        intent_id: 'intent-0100-1',
      }),
    ).rejects.toMatchObject(DENIED);
    await expect(
      h.link.unlink(s, { link_id: 'x', intent_id: 'intent-0100-2' }),
    ).rejects.toMatchObject(DENIED);
    await expect(
      h.repair.split(s, REV, {
        evidence_refs: ['e'],
        moves: [{ record_type: 'a', record_id: 'b', settled: false }],
        intent_id: 'intent-0100-3',
      }),
    ).rejects.toMatchObject(DENIED);
    await expect(h.intake.submit(s, app)).rejects.toMatchObject(DENIED);
    expect(h.provider.calls).toEqual([]);
    expect(h.db.txOpened).toBe(0);
  });

  it('BP-BLUEPRINT-0100-001 FR-001: a token role label or parent/wildcard capability cannot enable the operation', async () => {
    const h = build();
    const base = await snapshotFor(P1, [
      'identity',
      'identity.*',
      '*',
      'admin',
    ]);
    const withLabel = Object.freeze({
      ...base,
      role: 'platform_admin',
      roles: ['owner'],
    }) as typeof base;
    await expect(
      h.link.link(withLabel, {
        provider: 'google',
        proof: 'okp',
        intent_id: 'intent-0100-4',
      }),
    ).rejects.toMatchObject(DENIED);
    expect(h.db.links).toHaveLength(0);
  });

  it('BP-BLUEPRINT-0100-001 FR-001: a capability for a neighbouring operation does not enable this one', async () => {
    const h = build();
    await expect(
      h.link.link(await snapshotFor(P1, ['identity.unlink']), {
        provider: 'google',
        proof: 'okp',
        intent_id: 'intent-0100-5',
      }),
    ).rejects.toMatchObject(DENIED);
    await expect(
      h.intake.submit(await snapshotFor(P1, ['identity.link']), app),
    ).rejects.toMatchObject(DENIED);
  });

  it('BP-BLUEPRINT-0100-001 FR-001: a capability held in another leaf school does not enable a resource in this school', async () => {
    const h = build();
    const otherLeaf = await snapshotFor(P1, ['application.submit'], {
      leaf: '20000000-0000-4000-8000-0000000000ff',
    });
    await expect(h.intake.submit(otherLeaf, app)).rejects.toMatchObject(DENIED);
    expect(h.db.intakes).toHaveLength(0);
  });

  it('BP-BLUEPRINT-0100-001 FR-001: a revoked or principal-less subject is denied even with the exact capability', async () => {
    const h = build();
    const revoked = await snapshotFor(P1, ['application.submit'], {
      revoked: true,
    });
    await expect(h.intake.submit(revoked, app)).rejects.toMatchObject(DENIED);
    const ghost = await buildAuthorizationSnapshot(
      {
        user: async () => null,
        tenant: async () => null,
        grants: async () => ['application.submit'],
        revoked: async () => false,
      },
      { subjectId: P1, assurance: 'aal2', leafSchoolId: SCH },
    );
    await expect(h.intake.submit(ghost, app)).rejects.toBeTruthy();
    expect(h.db.intakes).toHaveLength(0);
  });

  it('BP-BLUEPRINT-0100-001 FR-001: authorization is granted only by the exact capability, independent of the provider proof (success path)', async () => {
    const h = build();
    const r = await h.intake.submit(
      await snapshotFor(P1, ['application.submit']),
      app,
    );
    expect(r.received).toBe(true);
    expect(h.db.intakes).toHaveLength(1);
    expect(h.provider.calls).toEqual([]);
  });
});
