/**
 * Feature 83 FR-012 / US-83.7 (BP-PRIVACY-RIGHTS-001): the god-file split of
 * the rights-case controller and services keeps routes, deny-by-default
 * grants, compare-and-set transitions, tenant and school predicates and
 * in-transaction audit unchanged. Written, not run (owner order 2026-11-10).
 */
import {
  HTTP_CODE_METADATA,
  METHOD_METADATA,
  GUARDS_METADATA,
  PATH_METADATA,
} from '@nestjs/common/constants';
import { RequestMethod } from '@nestjs/common';
import { ROLES_KEY } from '../auth/roles.decorator';
import { RightsCasesController } from './rights-cases.controller';
import { LocalePolicyRightsController } from '../locale-policy/locale-policy-rights.controller';
import { RolesGuard } from '../auth/roles.guard';
import { RightsCaseFulfilmentController } from './rights-case-fulfilment.controller';
import { RightsCaseExportController } from './rights-case-export.controller';
import {
  RightsCaseDecisionService,
  invalidTransition,
} from './rights-case-decision.service';
import { RightsCaseFulfilmentService } from './rights-case-fulfilment.service';
import { planRightsWorkItems } from './rights-case-transition-helper';
import { PrivacyActor } from './privacy-rights-scope.helper';

const TENANT = '11111111-1111-4111-8111-111111111111';
const SCHOOL = '22222222-2222-4222-8222-222222222222';
const SUBJECT = '66666666-6666-4666-8666-666666666666';
const actor: PrivacyActor = {
  tenantId: TENANT,
  userId: '44444444-4444-4444-8444-444444444444',
  scope: { tenantWide: false, organizationIds: [SCHOOL] },
};

function route(target: object, method: string) {
  const fn = (target as Record<string, unknown>)[method] as object;
  return {
    path: Reflect.getMetadata(PATH_METADATA, fn),
    verb: Reflect.getMetadata(METHOD_METADATA, fn),
    code: Reflect.getMetadata(HTTP_CODE_METADATA, fn),
    roles: Reflect.getMetadata(ROLES_KEY, fn),
  };
}

describe('FR-012 the split keeps every rights-case route and its deny-by-default grant', () => {
  const proto = RightsCasesController.prototype;
  it.each([
    ['verify', ':id/verify'],
    ['decide', ':id/decide'],
    ['appeal', ':id/appeal'],
  ])('%s stays POST %s returning 200 with no granted role', (m, path) => {
    expect(route(proto, m)).toEqual({
      path,
      verb: RequestMethod.POST,
      code: 200,
      roles: [],
    });
  });

  it('list keeps its path', () => {
    expect(route(proto, 'list')).toMatchObject({ verb: RequestMethod.GET });
    expect(Reflect.getMetadata(PATH_METADATA, RightsCasesController)).toBe(
      'privacy/rights-cases',
    );
  });

  // OP-DEDUP-RIGHTS: open (POST /) and get (GET :id) duplicated the feature 24
  // routes; the surviving feature 24 handlers keep the path, status code and
  // the empty feature 83 grant.
  it('OP-DEDUP-RIGHTS open and get keep their paths, status codes and empty grant on the survivor', () => {
    const survivor = LocalePolicyRightsController.prototype;
    expect(route(survivor, 'open')).toMatchObject({
      path: '/',
      verb: RequestMethod.POST,
      code: 202,
      roles: [],
    });
    expect(route(survivor, 'read')).toMatchObject({
      path: ':id',
      verb: RequestMethod.GET,
      roles: [],
    });
    for (const m of ['open', 'read']) {
      expect(
        Reflect.getMetadata(GUARDS_METADATA, survivor[m as 'open']),
      ).toContain(RolesGuard);
    }
    expect(
      Reflect.getMetadata(PATH_METADATA, LocalePolicyRightsController),
    ).toBe('privacy/rights-cases');
  });

  it('fulfilment and export routes are denied by default too', () => {
    for (const m of ['recordAttempt', 'close', 'appendCorrection']) {
      expect(route(RightsCaseFulfilmentController.prototype, m).roles).toEqual(
        [],
      );
    }
    for (const m of ['prepare', 'issue', 'redeem']) {
      expect(route(RightsCaseExportController.prototype, m).roles).toEqual([]);
    }
  });
});

function txMock(caseRow: Record<string, unknown> | null) {
  const tx = {
    rights_cases: {
      findFirst: jest.fn().mockResolvedValue(caseRow),
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      findFirstOrThrow: jest.fn().mockResolvedValue({ id: 'c1' }),
    },
    rights_work_items: {
      upsert: jest.fn().mockResolvedValue({}),
      findMany: jest.fn().mockResolvedValue([]),
    },
    rights_receipts: { create: jest.fn().mockResolvedValue({}) },
    students: { findFirst: jest.fn().mockResolvedValue({ id: SUBJECT }) },
    user_roles: { findFirst: jest.fn().mockResolvedValue(null) },
    public_users: { findFirst: jest.fn().mockResolvedValue(null) },
    audit_logs: { create: jest.fn().mockResolvedValue({}) },
  };
  const prisma = {
    $transaction: jest.fn(async (fn: (t: typeof tx) => unknown) => fn(tx)),
  };
  return { tx, prisma };
}

const verifiedRow = {
  id: 'c1',
  status: 'RECEIVED',
  case_type: 'ACCESS',
  version: 3,
  organization_id: SCHOOL,
  decision: null,
};

describe('FR-012 a case transition is a versioned, scoped compare-and-set with its audit row', () => {
  it('verify predicates tenant, school and version and audits in the same transaction', async () => {
    const { tx, prisma } = txMock(verifiedRow);
    const svc = new RightsCaseDecisionService(prisma as never);
    await svc.verifyIdentity(actor, 'c1', {
      expected_version: 3,
      requester_authority: 'SUBJECT',
      subject_ref: SUBJECT,
      authority_evidence_ref: 'ev-1',
    });
    expect(tx.rights_cases.findFirst.mock.calls[0][0].where).toMatchObject({
      id: 'c1',
      tenant_id: TENANT,
      organization_id: { in: [SCHOOL] },
    });
    expect(tx.rights_cases.updateMany.mock.calls[0][0].where).toMatchObject({
      id: 'c1',
      tenant_id: TENANT,
      organization_id: { in: [SCHOOL] },
      version: 3,
    });
    expect(tx.rights_cases.updateMany.mock.calls[0][0].data).toMatchObject({
      status: 'IDENTITY_VERIFIED',
      version: { increment: 1 },
    });
    expect(tx.audit_logs.create.mock.calls[0][0].data).toMatchObject({
      action: 'privacy.rights_case.identity_verified',
      resource_id: 'c1',
    });
  });

  it('a stale version is refused before any write', async () => {
    const { tx, prisma } = txMock(verifiedRow);
    const svc = new RightsCaseDecisionService(prisma as never);
    await expect(
      svc.appeal(actor, 'c1', { expected_version: 2, reason: 'r' }),
    ).rejects.toMatchObject({
      response: { code: 'RIGHTS.CASE.VERSION_STALE' },
    });
    expect(tx.rights_cases.updateMany).not.toHaveBeenCalled();
  });

  it('an invalid transition keeps the shared refusal exported from the service', async () => {
    const { prisma } = txMock({ ...verifiedRow, status: 'CLOSED' });
    const svc = new RightsCaseDecisionService(prisma as never);
    await expect(
      svc.decide(actor, 'c1', {
        expected_version: 3,
        decision: 'GRANTED',
        reason: 'ok',
      }),
    ).rejects.toMatchObject({ response: invalidTransition().getResponse() });
  });

  it('closure writes the receipt with notice and appeal path and audits it', async () => {
    const { tx, prisma } = txMock({
      ...verifiedRow,
      status: 'DECIDED',
      decision: 'DENIED',
    });
    const svc = new RightsCaseFulfilmentService(prisma as never);
    const out = await svc.close(actor, 'c1', {
      expected_version: 3,
      notice: 'Denied: no matching record',
      appeal_path: 'Write to the school DPO',
    });
    expect(out.status).toBe('CLOSED');
    expect(tx.rights_receipts.create.mock.calls[0][0].data).toMatchObject({
      tenant_id: TENANT,
      appeal_path: 'Write to the school DPO',
    });
    expect(tx.rights_cases.updateMany.mock.calls[0][0].where).toMatchObject({
      tenant_id: TENANT,
      organization_id: { in: [SCHOOL] },
      version: 3,
    });
    expect(tx.audit_logs.create).toHaveBeenCalledTimes(1);
  });
});

describe('US-83.7 the decision plan is unchanged for erasure and requested stores', () => {
  it('erasure still plans the whole store inventory', () => {
    const plan = planRightsWorkItems(
      'ERASURE',
      { expected_version: 1, decision: 'GRANTED', reason: 'r' },
      null,
    );
    expect(plan.map((p) => p.store)).toContain('TOMBSTONE');
    expect(plan.length).toBe(9);
  });

  it('a duplicate requested store is planned once', () => {
    const plan = planRightsWorkItems(
      'ACCESS',
      {
        expected_version: 1,
        decision: 'GRANTED',
        reason: 'r',
        stores: ['DATABASE', 'DATABASE'],
      },
      null,
    );
    expect(plan).toEqual([
      { store: 'DATABASE', state: 'PENDING', lawfulExceptionRef: null },
    ]);
  });
});
