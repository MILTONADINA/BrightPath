import { Logger } from '@nestjs/common';
import { ApproverGrantsService } from './approver-grants.service';
import { NamedApproverService } from './named-approver.service';
import { approverOperation } from './approver-families';
import {
  ADMIN,
  FAMILY,
  FOREIGN,
  NOW,
  PERSON,
  SCHOOL,
  SIBLING,
  TENANT,
  actor,
  input,
  world,
} from './approver-grants.spec-helper';

/** feature-30 Data Ownership & Isolation, "Predicates": one adverse row per
 * query family, identical to a matching row except for its tenant or school.
 */
const ELSEWHERE = [
  ['another tenant', { tenant_id: FOREIGN }],
  ['another school of the same tenant', { organization_id: SIBLING }],
] as const;
const service = (w: ReturnType<typeof world>) =>
  new ApproverGrantsService(w.prisma);
const isNamed = (w: ReturnType<typeof world>) =>
  new NamedApproverService(w.prisma, {
    user: { tenant_id: TENANT },
  }).isNamedApprover(SCHOOL, FAMILY, PERSON, NOW);
const revocation = (grantId: unknown) => ({
  organizationId: SCHOOL,
  family: FAMILY,
  grantId: String(grantId),
  intentId: 'intent-revoke-1',
  reason: 'Ended',
});

beforeAll(() => {
  jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
});
afterAll(() => jest.restoreAllMocks());

describe.each(ELSEWHERE)('rows of %s are neither read nor written', (_, at) => {
  it('nomination lookup', async () => {
    const w = world();
    w.nominated(at);
    expect(await isNamed(w)).toBe(false);
  });

  it('revocation lookup of the check', async () => {
    const w = world();
    const grant = w.nominated();
    w.db.access_grant_revocations.rows.push({
      tenant_id: TENANT,
      organization_id: SCHOOL,
      grant_id: grant.id,
      revoked_at: NOW,
      ...at,
    });
    expect(await isNamed(w)).toBe(true);
  });

  it('issue intent lookup', async () => {
    const w = world();
    const body = input();
    w.seed({ ...at, principal_id: PERSON, intent_id: body.intentId });
    const grant = await service(w).issue(actor(), body, NOW);
    expect(grant.tenant_id).toBe(TENANT);
    expect(grant.organization_id).toBe(SCHOOL);
    expect(w.db.access_grant_events.rows).toHaveLength(1);
  });

  it('revocation target', async () => {
    const w = world();
    const grant = w.nominated(at);
    await expect(
      service(w).revoke(actor(), revocation(grant.id), NOW),
    ).rejects.toMatchObject({ response: { code: 'APPROVER_GRANT_NOT_FOUND' } });
    expect(w.db.access_grant_revocations.rows).toHaveLength(0);
    expect(w.db.access_grant_events.rows).toHaveLength(0);
    expect(w.db.audit_logs.rows).toHaveLength(0);
  });

  it('revocation intent lookup', async () => {
    const w = world();
    const grant = w.nominated();
    w.db.access_grant_revocations.rows.push({
      tenant_id: TENANT,
      organization_id: SCHOOL,
      grant_id: 'another-grant',
      intent_id: 'intent-revoke-1',
      revoked_at: NOW,
      ...at,
    });
    await service(w).revoke(actor(), revocation(grant.id), NOW);
    expect(w.db.access_grant_revocations.rows).toHaveLength(2);
  });

  it('already-revoked lookup', async () => {
    const w = world();
    const grant = w.nominated();
    w.db.access_grant_revocations.rows.push({
      tenant_id: TENANT,
      organization_id: SCHOOL,
      grant_id: grant.id,
      intent_id: 'intent-elsewhere',
      revoked_at: NOW,
      ...at,
    });
    await service(w).revoke(actor(), revocation(grant.id), NOW);
    expect(w.db.access_grant_revocations.rows).toHaveLength(2);
    expect(await isNamed(w)).toBe(false);
  });

  it('duty conflict lookup', async () => {
    const w = world();
    w.nominated({ operations: [approverOperation('university.waivers')] });
    w.db.access_duty_conflicts.rows.push({
      tenant_id: TENANT,
      organization_id: SCHOOL,
      operation_a: approverOperation(FAMILY),
      operation_b: approverOperation('university.waivers'),
      ...at,
    });
    await expect(
      service(w).issue(actor(), input(), NOW),
    ).resolves.toBeDefined();
  });

  it('nominee membership lookup', async () => {
    const w = world();
    const member = w.db.user_roles.rows.find((row) => row.user_id === PERSON);
    Object.assign(member ?? {}, at);
    await expect(service(w).issue(actor(), input(), NOW)).rejects.toMatchObject(
      {
        response: { code: 'APPROVER_PERSON_NOT_IN_SCHOOL' },
      },
    );
    expect(w.db.access_grant_events.rows).toHaveLength(0);
  });
});

describe('another tenant', () => {
  it('a person profile of another tenant cannot be nominated or checked', async () => {
    const w = world();
    w.nominated();
    w.db.profiles.rows[1].tenant_id = FOREIGN;
    expect(await isNamed(w)).toBe(false);
    await expect(service(w).issue(actor(), input(), NOW)).rejects.toThrow();
    expect(w.db.access_grant_events.rows).toHaveLength(0);
  });

  it('a school record of another tenant cannot be checked', async () => {
    const w = world();
    w.nominated();
    w.db.organizations.rows[0].tenant_id = FOREIGN;
    expect(await isNamed(w)).toBe(false);
  });

  it('appends withdrawal history under the authenticated tenant and leaf only', async () => {
    const w = world();
    const grant = w.nominated();
    await service(w).revoke(actor(), revocation(grant.id), NOW);
    for (const rows of [
      w.db.access_grant_revocations.rows,
      w.db.access_grant_events.rows,
    ])
      expect(rows).toEqual([
        expect.objectContaining({
          tenant_id: TENANT,
          organization_id: SCHOOL,
        }),
      ]);
    expect(w.db.audit_logs.rows).toEqual([
      expect.objectContaining({
        tenant_id: TENANT,
        school_id: SCHOOL,
        user_id: ADMIN,
      }),
    ]);
  });
});
