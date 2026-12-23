import { Test } from '@nestjs/testing';
import { ContextIdFactory } from '@nestjs/core';
import { PrismaService } from '../prisma/prisma.service';
import { ApproverGrantsModule } from './approver-grants.module';
import { ApproverGrantsService } from './approver-grants.service';
import { APPROVER_FAMILIES, approverOperation } from './approver-families';
import {
  NAMED_APPROVER,
  NamedApproverService,
  type NamedApproverPort,
} from './named-approver.service';
import { nominations, schoolGrant } from './approver-grants-read.helper';
import { nominationStore, requireReason } from './approver-grants-store.helper';
import {
  ADMIN,
  END,
  FAMILY,
  FOREIGN,
  NOW,
  OTHER,
  PERSON,
  SCHOOL,
  SIBLING,
  TENANT,
  actor,
  input,
  world,
} from './approver-grants.spec-helper';

describe('school-named approver authorization', () => {
  it('rejects a foreign-tenant nomination even when it claims this leaf identifier', async () => {
    const w = world();
    w.nominated({ tenant_id: FOREIGN });
    const check = new NamedApproverService(w.prisma, {
      user: { tenant_id: TENANT },
    });
    expect(await check.isNamedApprover(SCHOOL, FAMILY, PERSON, NOW)).toBe(
      false,
    );
  });
  it('has a closed, unique, additive family vocabulary and refuses wildcard/unknown/prototype values', () => {
    expect(new Set(APPROVER_FAMILIES).size).toBe(APPROVER_FAMILIES.length);
    for (const family of APPROVER_FAMILIES)
      expect(approverOperation(family)).toBe(`school.named_approver.${family}`);
    for (const invalid of ['*', '', 'toString', 'BP-COMMS-BLOCK-001'])
      expect(() => approverOperation(invalid)).toThrow();
  });

  it('reports no-approver refusal; administrators and operators have no automatic approval', async () => {
    const w = world();
    const check = new NamedApproverService(w.prisma, {
      user: { tenant_id: TENANT },
    });
    expect(await check.decision(SCHOOL, FAMILY, ADMIN, NOW)).toBe(
      'APPROVER_NOT_NAMED_YET',
    );
    await expect(
      check.requireNamedApprover(SCHOOL, FAMILY, ADMIN, NOW),
    ).rejects.toMatchObject({
      response: {
        code: 'APPROVER_NOT_NAMED_YET',
        message: 'No approver named yet',
      },
    });
    w.seed({
      principal_id: OTHER,
      role: 'platform_operator',
      scope_kind: 'PLATFORM',
      tenant_id: null,
      organization_id: null,
    });
    expect(await check.isNamedApprover(SCHOOL, FAMILY, OTHER, NOW)).toBe(false);
    expect(await check.isNamedApprover(SCHOOL, FAMILY, ADMIN)).toBe(false);
  });

  it('a school with exactly one person cannot bootstrap by self naming', async () => {
    const w = world();
    w.db.profiles.rows.splice(1);
    w.db.user_roles.rows.splice(1);
    expect(w.db.profiles.rows).toHaveLength(1);
    const check = new NamedApproverService(w.prisma, {
      user: { tenant_id: TENANT },
    });
    expect(await check.decision(SCHOOL, FAMILY, ADMIN, NOW)).toBe(
      'APPROVER_NOT_NAMED_YET',
    );
    await expect(
      new ApproverGrantsService(w.prisma).issue(
        actor(),
        input({ personId: ADMIN }),
        NOW,
      ),
    ).rejects.toMatchObject({ response: { code: 'APPROVER_SELF_NAMING' } });
    expect(w.db.access_grant_events.rows).toHaveLength(0);
  });

  it('admits exactly the nominated person, family, tenant and school, and no sibling or role substitute', async () => {
    const w = world();
    w.nominated();
    const check = new NamedApproverService(w.prisma, {
      user: { tenant_id: TENANT },
    });
    expect(await check.isNamedApprover(SCHOOL, FAMILY, PERSON, NOW)).toBe(true);
    await expect(
      check.requireNamedApprover(SCHOOL, FAMILY, PERSON, NOW),
    ).resolves.toBeUndefined();
    expect(await check.decision(SCHOOL, FAMILY, ADMIN, NOW)).toBe(
      'APPROVER_NOT_NAMED',
    );
    await expect(
      check.requireNamedApprover(SCHOOL, FAMILY, ADMIN, NOW),
    ).rejects.toMatchObject({ response: { code: 'APPROVER_NOT_NAMED' } });
    expect(await check.isNamedApprover(SIBLING, FAMILY, PERSON, NOW)).toBe(
      false,
    );
    expect(
      await check.isNamedApprover(SCHOOL, 'university.waivers', PERSON, NOW),
    ).toBe(false);
    const foreign = new NamedApproverService(w.prisma, {
      user: { tenant_id: FOREIGN },
    });
    expect(await foreign.isNamedApprover(SCHOOL, FAMILY, PERSON, NOW)).toBe(
      false,
    );
    expect(w.db.access_grants.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          tenant_id: TENANT,
          organization_id: SIBLING,
          scope_kind: 'SCHOOL',
          operations: { equals: [approverOperation(FAMILY)] },
        }),
      }),
    );
  });

  it.each([
    ['before start', new Date('2026-12-20T10:00:00.000Z'), false],
    ['at start', new Date('2026-12-21T10:00:00.000Z'), true],
    ['before end', NOW, true],
    ['at end', END, false],
  ])('uses half-open effective windows: %s', async (_label, at, allowed) => {
    const w = world();
    w.nominated();
    expect(
      await new NamedApproverService(w.prisma, {
        user: { tenant_id: TENANT },
      }).isNamedApprover(SCHOOL, FAMILY, PERSON, at),
    ).toBe(allowed);
  });

  it('sees append-only revocation immediately and applies its exact tenant/school/time', async () => {
    const w = world();
    const grant = w.nominated();
    const check = new NamedApproverService(w.prisma, {
      user: { tenant_id: TENANT },
    });
    w.db.access_grant_revocations.rows.push({
      grant_id: grant.id,
      tenant_id: FOREIGN,
      organization_id: SCHOOL,
      revoked_at: NOW,
    });
    w.db.access_grant_revocations.rows.push({
      grant_id: grant.id,
      tenant_id: TENANT,
      organization_id: SIBLING,
      revoked_at: NOW,
    });
    expect(await check.isNamedApprover(SCHOOL, FAMILY, PERSON, NOW)).toBe(true);
    w.db.access_grant_revocations.rows.push({
      grant_id: grant.id,
      tenant_id: TENANT,
      organization_id: SCHOOL,
      revoked_at: END,
    });
    expect(await check.isNamedApprover(SCHOOL, FAMILY, PERSON, NOW)).toBe(true);
    w.db.access_grant_revocations.rows.push({
      grant_id: grant.id,
      tenant_id: TENANT,
      organization_id: SCHOOL,
      revoked_at: NOW,
    });
    expect(await check.isNamedApprover(SCHOOL, FAMILY, PERSON, NOW)).toBe(
      false,
    );
    expect(w.db.access_grant_revocations.findMany).toHaveBeenLastCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          tenant_id: TENANT,
          organization_id: SCHOOL,
          revoked_at: { lte: NOW },
        }),
      }),
    );
  });

  it.each([
    {},
    { user: {} },
    { user: { tenant_id: TENANT, actorSub: OTHER } },
    { user: { tenant_id: TENANT, impersonationSessionId: 'session-1' } },
  ])(
    'fails closed without an unimpersonated authenticated tenant: %j',
    async (request) => {
      const w = world();
      w.nominated();
      expect(
        await new NamedApproverService(w.prisma, request).isNamedApprover(
          SCHOOL,
          FAMILY,
          PERSON,
          NOW,
        ),
      ).toBe(false);
      expect(w.db.access_grants.findMany).not.toHaveBeenCalled();
    },
  );

  it('refuses invalid instants, suspended people and archived schools; store failure never grants', async () => {
    const w = world();
    w.nominated();
    const check = new NamedApproverService(w.prisma, {
      user: { tenant_id: TENANT },
    });
    expect(
      await check.isNamedApprover(SCHOOL, FAMILY, PERSON, new Date('invalid')),
    ).toBe(false);
    w.db.profiles.rows.find((row) => row.id === PERSON)!.status = 'suspended';
    expect(await check.isNamedApprover(SCHOOL, FAMILY, PERSON, NOW)).toBe(
      false,
    );
    w.db.profiles.rows.find((row) => row.id === PERSON)!.status = 'active';
    w.db.organizations.rows[0].archived_at = NOW;
    expect(await check.isNamedApprover(SCHOOL, FAMILY, PERSON, NOW)).toBe(
      false,
    );
    w.db.organizations.rows[0].archived_at = null;
    w.db.access_grants.findMany.mockRejectedValueOnce(
      new Error('store unavailable'),
    );
    await expect(
      check.isNamedApprover(SCHOOL, FAMILY, PERSON, NOW),
    ).rejects.toThrow('store unavailable');
  });

  it('does not turn a capped lookup into no approver or an allow', async () => {
    const w = world();
    for (let i = 0; i < 201; i++) w.nominated();
    await expect(
      nominations(w.tx, {
        tenantId: TENANT,
        organizationId: SCHOOL,
        family: FAMILY,
        at: NOW,
      }),
    ).rejects.toMatchObject({
      response: { code: 'APPROVER_LOOKUP_INCOMPLETE' },
    });
  });

  it('rejects malformed database authority rather than casting it into a school grant', () => {
    const row = {
      id: 'grant-1',
      tenant_id: TENANT,
      organization_id: SCHOOL,
      scope_kind: 'SCHOOL',
      principal_id: PERSON,
      role: null,
      operations: [],
      purposes: [],
      forbidden_purposes: [],
      delegable: false,
      mfa_condition: 'NONE',
      effective_from: NOW,
      effective_to: END,
      status: 'ACTIVE',
      version: 1,
      parent_grant_id: null,
      granted_by: ADMIN,
      intent_id: 'intent-1',
      request_digest: 'digest-1',
      grant_key: 'test-key-1',
      created_at: NOW,
      updated_at: NOW,
    };
    for (const overrides of [
      { tenant_id: null },
      { organization_id: null },
      { scope_kind: 'TENANT' },
      { mfa_condition: 'unknown' },
      { status: 'unknown' },
    ])
      expect(() => schoolGrant({ ...row, ...overrides })).toThrow();
    expect(
      schoolGrant({ ...row, status: 'REVOKED', mfa_condition: 'REQUIRED' })
        .status,
    ).toBe('REVOKED');
    expect(schoolGrant({ ...row, status: 'SUPERSEDED' }).status).toBe(
      'SUPERSEDED',
    );
  });

  it('binds a real Nest request-scoped port with exact arguments and no caller-selected tenant', async () => {
    const w = world();
    w.nominated();
    const module = await Test.createTestingModule({
      imports: [ApproverGrantsModule],
    })
      .overrideProvider(PrismaService)
      .useValue(w.prisma)
      .compile();
    const context = ContextIdFactory.create();
    module.registerRequestByContextId({ user: { tenant_id: TENANT } }, context);
    const port = await module.resolve<NamedApproverPort>(
      NAMED_APPROVER,
      context,
    );
    expect(await port.isNamedApprover(SCHOOL, FAMILY, PERSON, NOW)).toBe(true);
    expect(await port.isNamedApprover(SIBLING, FAMILY, PERSON, NOW)).toBe(
      false,
    );
    await module.close();
  });
});

describe('canonical grant lifecycle specialization', () => {
  it('concurrent issue replay and revoke cannot recreate withdrawn authority', async () => {
    const w = world();
    const service = new ApproverGrantsService(w.prisma);
    const body = input();
    const grant = await service.issue(actor(), body, NOW);
    await Promise.all([
      service.issue(actor(), body, NOW),
      service.revoke(
        actor(),
        {
          organizationId: SCHOOL,
          family: FAMILY,
          grantId: grant.id,
          intentId: 'intent-revoke-1',
          reason: 'Ended',
        },
        NOW,
      ),
    ]);
    expect(w.db.access_grants.rows).toHaveLength(2);
    expect(w.db.access_grant_events.rows.map((row) => row.kind)).toEqual([
      'ISSUED',
      'REVOKED',
    ]);
    expect(
      await new NamedApproverService(w.prisma, {
        user: { tenant_id: TENANT },
      }).isNamedApprover(SCHOOL, FAMILY, PERSON, NOW),
    ).toBe(false);
  });
  it('issues once through the shared issuer with reason, actor, finite window and atomic audit; replays without writing', async () => {
    const w = world();
    const service = new ApproverGrantsService(w.prisma);
    const body = input();
    const first = await service.issue(actor(), body, NOW);
    expect(await service.issue(actor(), body, NOW)).toEqual(first);
    expect(w.db.access_grants.rows).toHaveLength(2);
    expect(w.db.access_grant_events.rows).toEqual([
      expect.objectContaining({
        grant_id: first.id,
        kind: 'ISSUED',
        actor_id: ADMIN,
        reason: body.reason,
        tenant_id: TENANT,
        organization_id: SCHOOL,
      }),
    ]);
    expect(w.db.audit_logs.rows).toHaveLength(1);
    expect(first.operations).toEqual([approverOperation(FAMILY)]);
    expect(first.effective_from).toEqual(NOW);
    expect(first.effective_to).toEqual(END);
    await expect(
      service.issue(actor(), { ...body, reason: 'different' }, NOW),
    ).rejects.toMatchObject({ response: { code: 'APPROVER_INTENT_CONFLICT' } });
  });

  it('self-naming typed in another case is refused by name, before any write', async () => {
    const w = world();
    const lettered = 'abcdefab-0000-4000-8000-00000000000a';
    w.db.profiles.rows.push({
      id: lettered,
      tenant_id: TENANT,
      status: 'active',
    });
    w.db.user_roles.rows.push({
      id: 'role-lettered',
      user_id: lettered,
      tenant_id: TENANT,
      organization_id: SCHOOL,
    });
    w.seed({
      principal_id: lettered,
      intent_id: 'intent-lettered',
      grant_key: 'test-key-lettered',
    });
    await expect(
      new ApproverGrantsService(w.prisma).issue(
        actor(lettered),
        input({ personId: lettered.toUpperCase() }),
        NOW,
      ),
    ).rejects.toMatchObject({ response: { code: 'APPROVER_SELF_NAMING' } });
    expect(w.db.access_grant_events.rows).toHaveLength(0);
  });

  it('self-naming is refused and an administrator can be nominated only by another administrator', async () => {
    const w = world();
    const service = new ApproverGrantsService(w.prisma);
    await expect(
      service.issue(actor(), input({ personId: ADMIN }), NOW),
    ).rejects.toMatchObject({ response: { code: 'APPROVER_SELF_NAMING' } });
    w.seed({ principal_id: OTHER, granted_by: ADMIN });
    const grant = await service.issue(
      actor(OTHER),
      input({ personId: ADMIN }),
      NOW,
    );
    expect(grant.principal_id).toBe(ADMIN);
    expect(grant.granted_by).toBe(OTHER);
    expect(
      await new NamedApproverService(w.prisma, {
        user: { tenant_id: TENANT },
      }).isNamedApprover(SCHOOL, FAMILY, ADMIN, NOW),
    ).toBe(true);
  });

  it.each([
    'no grant',
    'operator',
    'revoked',
    'expired',
    'scheduled',
    'sibling',
    'foreign',
    'suspended',
    'impersonated',
    'no step-up',
  ])(
    'only the current exact-school administrator may nominate: %s',
    async (mode) => {
      const w = world();
      const principal = actor();
      const admin = w.db.access_grants.rows[0];
      if (mode === 'no grant') w.db.access_grants.rows.splice(0);
      if (mode === 'operator')
        Object.assign(admin, {
          role: 'platform_operator',
          tenant_id: null,
          organization_id: null,
          scope_kind: 'PLATFORM',
        });
      if (mode === 'revoked')
        w.db.access_grant_revocations.rows.push({
          tenant_id: TENANT,
          organization_id: SCHOOL,
          grant_id: admin.id,
        });
      if (mode === 'expired') admin.effective_to = NOW;
      if (mode === 'scheduled') admin.effective_from = END;
      if (mode === 'sibling') admin.organization_id = SIBLING;
      if (mode === 'foreign') admin.tenant_id = FOREIGN;
      if (mode === 'suspended') w.db.profiles.rows[0].status = 'suspended';
      if (mode === 'impersonated') principal.impersonated = true;
      if (mode === 'no step-up') principal.mfaVerified = false;
      await expect(
        new ApproverGrantsService(w.prisma).issue(principal, input(), NOW),
      ).rejects.toMatchObject({
        response: { code: 'APPROVER_ISSUER_REQUIRED' },
      });
      expect(w.db.access_grant_events.rows).toHaveLength(0);
    },
  );

  it('revalidates issuer authority under the same school lock as revocation', async () => {
    const w = world();
    w.db.$executeRaw.mockImplementationOnce(() => {
      w.db.access_grants.rows.splice(0);
      return Promise.resolve(1);
    });
    await expect(
      new ApproverGrantsService(w.prisma).issue(actor(), input(), NOW),
    ).rejects.toThrow();
    expect(w.db.$executeRaw).toHaveBeenCalledTimes(1);
    expect(w.db.access_grant_events.rows).toHaveLength(0);
  });

  it('refuses bad windows, reasons, backdating, inactive/foreign/unrelated nominees and non-leaf scope', async () => {
    const w = world();
    const service = new ApproverGrantsService(w.prisma);
    for (const change of [
      { effectiveTo: NOW },
      { effectiveFrom: new Date('invalid') },
      { effectiveTo: new Date('invalid') },
      { reason: '' },
      { reason: 'x'.repeat(501) },
      { effectiveFrom: new Date('2026-12-21T10:00:00.000Z') },
      { personId: 'missing' },
      { organizationId: 'missing' },
      { organizationId: SIBLING },
    ]) {
      await expect(
        service.issue(actor(), input(change), NOW),
      ).rejects.toThrow();
    }
    w.db.profiles.rows[1].status = 'suspended';
    await expect(service.issue(actor(), input(), NOW)).rejects.toMatchObject({
      response: { code: 'APPROVER_PERSON_UNAVAILABLE' },
    });
    w.db.profiles.rows[1].status = 'active';
    w.db.user_roles.rows.splice(1, 1);
    await expect(service.issue(actor(), input(), NOW)).rejects.toMatchObject({
      response: { code: 'APPROVER_PERSON_NOT_IN_SCHOOL' },
    });
    expect(w.db.access_grant_events.rows).toHaveLength(0);
    expect(() => requireReason(' ')).toThrow();
  });

  it('refuses conflicting duties across families and duplicate/scheduled nominations', async () => {
    const w = world();
    const service = new ApproverGrantsService(w.prisma);
    const existing = w.nominated();
    await expect(service.issue(actor(), input(), NOW)).rejects.toMatchObject({
      response: { code: 'APPROVER_ALREADY_NAMED' },
    });
    existing.effective_from = END;
    await expect(service.issue(actor(), input(), NOW)).rejects.toThrow();
    existing.operations = [approverOperation('university.waivers')];
    w.db.access_duty_conflicts.rows.push({
      tenant_id: TENANT,
      organization_id: SCHOOL,
      operation_a: approverOperation(FAMILY),
      operation_b: approverOperation('university.waivers'),
    });
    await expect(service.issue(actor(), input(), NOW)).rejects.toThrow();
    expect(w.db.access_grant_events.rows).toHaveLength(0);
  });

  it('appends revoke, replays by actor-bound intent, and never edits the original grant', async () => {
    const w = world();
    const service = new ApproverGrantsService(w.prisma);
    const grant = await service.issue(actor(), input(), NOW);
    const before = structuredClone(w.db.access_grants.rows);
    const body = {
      organizationId: SCHOOL,
      family: FAMILY,
      grantId: grant.id,
      intentId: 'intent-revoke-1',
      reason: 'Appointment ended',
    };
    expect(await service.revoke(actor(), body, NOW)).toEqual(grant);
    expect(await service.revoke(actor(), body, NOW)).toEqual(grant);
    expect(w.db.access_grants.rows).toEqual(before);
    expect(w.db.access_grant_revocations.rows).toHaveLength(1);
    expect(w.db.access_grant_events.rows.map((row) => row.kind)).toEqual([
      'ISSUED',
      'REVOKED',
    ]);
    await expect(
      service.revoke(actor(), { ...body, reason: 'different' }, NOW),
    ).rejects.toMatchObject({ response: { code: 'APPROVER_INTENT_CONFLICT' } });
    await expect(
      service.revoke(actor(), { ...body, intentId: 'intent-revoke-2' }, NOW),
    ).rejects.toMatchObject({ response: { code: 'APPROVER_ALREADY_REVOKED' } });
  });

  it('refuses another school/family grant and self-revocation', async () => {
    const w = world();
    const grant = w.nominated();
    const service = new ApproverGrantsService(w.prisma);
    const body = {
      organizationId: SCHOOL,
      family: FAMILY,
      grantId: String(grant.id),
      intentId: 'intent-revoke-1',
      reason: 'Ended',
    };
    await expect(
      service.revoke(actor(), { ...body, family: 'university.waivers' }, NOW),
    ).rejects.toThrow();
    grant.organization_id = SIBLING;
    await expect(service.revoke(actor(), body, NOW)).rejects.toThrow();
    grant.organization_id = SCHOOL;
    grant.principal_id = ADMIN;
    await expect(service.revoke(actor(), body, NOW)).rejects.toMatchObject({
      response: { code: 'APPROVER_SELF_NAMING' },
    });
  });

  it('corrects by superseding lineage and revocation, preserving old rows and rolling back incomplete history', async () => {
    const w = world();
    const service = new ApproverGrantsService(w.prisma);
    const first = await service.issue(actor(), input(), NOW);
    const body = input({
      supersedesGrantId: first.id,
      reason: 'Correct effective window',
      effectiveTo: new Date('2026-12-24T10:00:00.000Z'),
    });
    const next = await service.issue(actor(), body, NOW);
    expect(next.parent_grant_id).toBe(first.id);
    expect(next.id).not.toBe(first.id);
    expect(await service.issue(actor(), body, NOW)).toEqual(next);
    expect(w.db.access_grants.rows).toHaveLength(3);
    expect(w.db.access_grant_revocations.rows[0].grant_id).toBe(first.id);
    expect(w.db.access_grant_events.rows.map((row) => row.kind)).toEqual([
      'ISSUED',
      'REVOKED',
      'ISSUED',
    ]);
    await expect(
      service.issue(
        actor(),
        input({ personId: OTHER, supersedesGrantId: next.id }),
        NOW,
      ),
    ).rejects.toMatchObject({
      response: { code: 'APPROVER_CORRECTION_SUBJECT_MISMATCH' },
    });
    w.db.audit_logs.create.mockRejectedValueOnce(new Error('audit failed'));
    await expect(
      service.issue(actor(), input({ supersedesGrantId: next.id }), NOW),
    ).rejects.toThrow('audit failed');
    expect(w.db.access_grants.rows).toHaveLength(3);
    expect(w.db.access_grant_revocations.rows).toHaveLength(1);
    expect(w.db.access_grant_events.rows).toHaveLength(3);
  });

  it('concurrent duplicate issue and competing revokes leave one consistent history', async () => {
    const w = world();
    const service = new ApproverGrantsService(w.prisma);
    const body = input();
    const issued = await Promise.all([
      service.issue(actor(), body, NOW),
      service.issue(actor(), body, NOW),
    ]);
    expect(issued[0].id).toBe(issued[1].id);
    const revocation = {
      organizationId: SCHOOL,
      family: FAMILY,
      grantId: issued[0].id,
      reason: 'Ended',
    };
    const results = await Promise.allSettled([
      service.revoke(
        actor(),
        { ...revocation, intentId: 'intent-revoke-1' },
        NOW,
      ),
      service.revoke(
        actor(),
        { ...revocation, intentId: 'intent-revoke-2' },
        NOW,
      ),
    ]);
    expect(results.map((result) => result.status)).toEqual([
      'fulfilled',
      'rejected',
    ]);
    expect(w.db.access_grant_revocations.rows).toHaveLength(1);
    expect(w.db.access_grant_events.rows).toHaveLength(2);
    expect(w.db.audit_logs.rows).toHaveLength(2);
  });

  it('store defaults preserve canonical parent and explicit school-scoped intent lookup', async () => {
    const w = world();
    const store = nominationStore(w.tx, {
      tenantId: TENANT,
      organizationId: SCHOOL,
      family: FAMILY,
      reason: 'Named',
    });
    expect(await store.findGrantByIntent(TENANT, 'missing')).toBeNull();
    expect(w.db.access_grants.findFirst).toHaveBeenCalledWith({
      where: {
        tenant_id: TENANT,
        organization_id: SCHOOL,
        scope_kind: 'SCHOOL',
        intent_id: 'missing',
      },
    });
    expect(
      await store.findLiveGrantSet({ principalId: PERSON, at: NOW }),
    ).toEqual({ grants: [], complete: true });
    for (let index = 0; index < 201; index++) {
      w.db.access_duty_conflicts.rows.push({
        tenant_id: TENANT,
        organization_id: SCHOOL,
        operation_a: 'duty-a',
        operation_b: 'duty-b',
      });
    }
    await expect(store.dutyConflicts(TENANT, SCHOOL)).rejects.toMatchObject({
      response: { code: 'APPROVER_LOOKUP_INCOMPLETE' },
    });
  });
});
