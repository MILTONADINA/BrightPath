import { Logger, type ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import {
  LOCALE_POLICY_OPERATION_KEY,
  LocalePolicyAdmissionGuard,
} from './locale-policy-admission.guard';
import { LocalePolicyCapabilityGuard } from './locale-policy-capability.guard';
import {
  LocalePolicySafeguardingBoundaryGuard,
  SAFEGUARDING_DOMAINS_KEY,
} from './locale-policy-safeguarding-boundary.guard';
import {
  assertIdentifierOnly,
  LOCALE_POLICY_AUDIT_EVENTS,
} from './locale-policy-audit.helper';
import { LocalePolicyErasureExecutorService } from './locale-policy-erasure-executor.service';
import { LocalePolicyErasureService } from './locale-policy-erasure.service';
import {
  ACTOR,
  actorInSchool,
  CASE,
  levelBody,
  mockPrisma,
  openErasureCase,
  SCHOOL,
  STRUCTURE,
  structureRow,
  SUBJECT,
  subjectRow,
  TENANT,
  withSchoolAndVariant,
  type MockPrisma,
  pinToday,
} from './locale-policy-fixtures.spec-helper';
import { LocalePolicyLevelStructureService } from './locale-policy-level-structure.service';
import { LocalePolicyRightsAuthorityService } from './locale-policy-rights-authority.service';
import { LocalePolicyRightsIntakeService } from './locale-policy-rights-intake.service';
import { LocalePolicySubjectService } from './locale-policy-subject.service';

/**
 * Feature 24 FR-004 (BP-AUDIT-WRITE-001, BP-AUDIT-ATOMICITY-001,
 * BP-GLOBAL-AC-007) on every protected mutation the feature exposes: level
 * structure create and supersede, subject create, supersede and archive,
 * rights-case intake, erasure-plan approval and execution. The root client and
 * the transaction client are distinct recorders over one mocked store, so the
 * proof sees WHICH client wrote: every effect and its audit fact must be
 * written on the transaction client, and the audit change set must be opaque
 * identifiers only (no subject identifier, name or evidence).
 */
type Recorded = { client: 'root' | 'tx'; model: string; method: string };
const WRITE =
  /^(create|createMany|update|updateMany|upsert|delete|deleteMany)$/;
const SUBJECT_IDENTIFIER = 'ADM-0424';

function split(db: MockPrisma) {
  const calls: Recorded[] = [];
  const view = (client: Recorded['client']) => {
    const out: Record<string, unknown> = {};
    for (const [model, value] of Object.entries(db)) {
      if (model === '$transaction' || typeof value !== 'object') continue;
      const wrapped: Record<string, unknown> = {};
      for (const [method, fn] of Object.entries(
        value as Record<string, (...a: unknown[]) => unknown>,
      )) {
        wrapped[method] = (...args: unknown[]) => {
          calls.push({ client, model, method });
          return fn(...args);
        };
      }
      out[model] = wrapped;
    }
    // The derived-row guard setting is session state, not a row effect.
    out.$executeRaw = db.$executeRaw;
    return out;
  };
  const tx = view('tx');
  const root = {
    ...view('root'),
    $transaction: (fn: (t: unknown) => unknown) => fn(tx),
  };
  return { root: root as never, calls };
}

function erasureCasePlanned(db: MockPrisma) {
  db.privacy_rights_cases.findFirst.mockResolvedValue({
    id: CASE,
    organization_id: SCHOOL,
    subject_ref: 'subject-1',
    right_kind: 'erasure',
    state: 'erasure_planned',
    clock_origin: new Date('2026-11-10T00:00:00Z'),
    deadline_policy_ref: null,
    matrix_version: null,
    privacy_erasure_work_items: [
      {
        id: 'a',
        copy_kind: 'provider',
        copy_ref: 'provider:a',
        state: 'pending',
        exception_ground: null,
        failure_class: null,
        attempts: 0,
      },
    ],
    _count: { privacy_rights_case_requests: 1 },
  });
  db.privacy_erasure_plans.findFirst.mockResolvedValue({
    id: 'plan-1',
    approved_by: 'approver',
  });
  db.privacy_erasure_work_items.findMany.mockResolvedValue([
    { state: 'failed', exception_ground: null },
  ]);
}

const erasure = (root: never) =>
  new LocalePolicyErasureService(
    root,
    new LocalePolicyErasureExecutorService(),
  );

const MUTATIONS: Array<
  [string, (db: MockPrisma, root: never) => Promise<unknown>]
> = [
  [
    'level structure create',
    (db, root) => {
      withSchoolAndVariant(db);
      db.academic_level_structures.create.mockResolvedValue(structureRow());
      return new LocalePolicyLevelStructureService(root).create(
        actorInSchool(),
        levelBody(),
      );
    },
  ],
  [
    'level structure supersede',
    (db, root) => {
      withSchoolAndVariant(db);
      db.academic_level_structures.findFirst.mockResolvedValue(structureRow());
      db.academic_level_structures.create.mockResolvedValue(
        structureRow({ id: 'new', version_no: 2, prior_version_id: STRUCTURE }),
      );
      const { organization_id: _org, ...rest } = levelBody({
        intent_id: 'intent-supersede-1',
        effective_from: '2028-01-01',
      });
      return new LocalePolicyLevelStructureService(root).supersede(
        actorInSchool(),
        STRUCTURE,
        SCHOOL,
        { ...rest, base_version_no: 1 } as never,
      );
    },
  ],
  [
    'subject create',
    (db, root) => {
      withSchoolAndVariant(db);
      db.academic_subject_versions.create.mockResolvedValue(subjectRow());
      return new LocalePolicySubjectService(root).create(actorInSchool(), {
        intent_id: 'intent-subject-0001',
        organization_id: SCHOOL,
        code: 'MATH',
        name: 'Mathematics',
        curriculum_version: '2027',
        schema_variant_id: subjectRow().schema_variant_id,
        effective_from: '2027-01-01',
      } as never);
    },
  ],
  [
    'subject supersede',
    (db, root) => {
      withSchoolAndVariant(db);
      db.academic_subject_versions.findFirst
        .mockResolvedValueOnce(subjectRow())
        .mockResolvedValue(null);
      db.academic_subject_versions.create.mockResolvedValue(
        subjectRow({ id: 'next', version_no: 2, prior_version_id: SUBJECT }),
      );
      return new LocalePolicySubjectService(root).supersede(
        actorInSchool(),
        SUBJECT,
        SCHOOL,
        {
          intent_id: 'intent-subject-0002',
          name: 'Mathematics II',
          curriculum_version: '2028',
          schema_variant_id: subjectRow().schema_variant_id,
          effective_from: '2028-01-01',
          base_version_no: 1,
        } as never,
      );
    },
  ],
  [
    'subject archive',
    (db, root) => {
      db.academic_subject_versions.findFirst.mockResolvedValue(subjectRow());
      db.academic_subject_versions.create.mockResolvedValue(
        subjectRow({ id: 'arch', version_no: 2, status: 'archived' }),
      );
      return new LocalePolicySubjectService(root).archive(
        actorInSchool(),
        SUBJECT,
        SCHOOL,
        { intent_id: 'intent-subject-0003', base_version_no: 1 } as never,
      );
    },
  ],
  [
    'rights case intake',
    (db, root) => {
      db.organizations.findFirst.mockResolvedValue({ id: SCHOOL });
      db.students.findFirst.mockResolvedValue({ id: 'student-1' });
      db.privacy_rights_cases.create.mockResolvedValue({ id: 'case-1' });
      return new LocalePolicyRightsIntakeService(
        root,
        new LocalePolicyRightsAuthorityService(),
      ).open(
        {
          tenantId: actorInSchool().tenantId,
          actorId: actorInSchool().actorId,
        },
        {
          intent_id: 'intent-rights-0001',
          organization_id: SCHOOL,
          right_kind: 'erasure',
          requester_kind: 'subject',
          subject_identifier: SUBJECT_IDENTIFIER,
          channel: 'portal',
        } as never,
      );
    },
  ],
  [
    'erasure plan approve',
    (db, root) => {
      openErasureCase(db);
      return erasure(root).approve(actorInSchool(), CASE, SCHOOL, {
        intent_id: 'intent-approve-1',
      } as never);
    },
  ],
  [
    'erasure plan execute',
    (db, root) => {
      erasureCasePlanned(db);
      return erasure(root).execute(actorInSchool(), CASE, SCHOOL, {
        intent_id: 'intent-exec-0001',
      } as never);
    },
  ],
];

pinToday();

describe('feature 24 BP-AUDIT-WRITE-001 FR-004 locale-policy audit atomicity', () => {
  it('feature 24 BP-AUDIT-WRITE-001 FR-004: every locale-policy mutation writes its effect and its audit fact on the one transaction client, with opaque identifiers only, a refused effect writes no audit, and no guard denial log carries a tenant, actor, path or body value', async () => {
    for (const [label, run] of MUTATIONS) {
      const db = mockPrisma();
      const { root, calls } = split(db);
      await run(db, root);
      const writes = calls.filter((c) => WRITE.test(c.method));
      const audits = writes.filter((c) => c.model === 'audit_logs');
      const effects = writes.filter((c) => c.model !== 'audit_logs');
      expect([label, writes.filter((c) => c.client === 'root')]).toEqual([
        label,
        [],
      ]);
      expect([label, effects.length > 0, audits.length > 0]).toEqual([
        label,
        true,
        true,
      ]);
      for (const call of db.audit_logs.create.mock.calls) {
        const data = call[0].data as {
          action: string;
          changes: Record<string, string | number | boolean | null>;
        };
        expect(LOCALE_POLICY_AUDIT_EVENTS as readonly string[]).toContain(
          data.action,
        );
        expect(() => assertIdentifierOnly(data.changes)).not.toThrow();
        expect(JSON.stringify(data)).not.toContain(SUBJECT_IDENTIFIER);
        expect(JSON.stringify(data)).not.toContain('Mathematics');
      }
    }

    // A refused effect (a current structure already exists) writes no audit.
    const refusedDb = mockPrisma();
    const refused = split(refusedDb);
    withSchoolAndVariant(refusedDb);
    refusedDb.academic_level_structures.count.mockResolvedValue(1);
    await expect(
      new LocalePolicyLevelStructureService(refused.root).create(
        actorInSchool(),
        levelBody(),
      ),
    ).rejects.toBeDefined();
    expect(refusedDb.audit_logs.create).not.toHaveBeenCalled();

    // Operational signals: every denial log the feature's guards emit carries
    // no tenant, actor, path parameter or body value.
    const warn = jest
      .spyOn(Logger.prototype, 'warn')
      .mockImplementation(() => undefined);
    try {
      const handler = () => undefined;
      Reflect.defineMetadata(
        LOCALE_POLICY_OPERATION_KEY,
        // PENDING register cells: refused by admission in every runtime.
        'LOCALE_SUBJECT_CREATE',
        handler,
      );
      Reflect.defineMetadata(
        SAFEGUARDING_DOMAINS_KEY,
        ['counseling', 'conduct'],
        handler,
      );
      const request = {
        user: { sub: ACTOR, tenant_id: TENANT },
        params: { id: CASE },
        body: { subject_identifier: SUBJECT_IDENTIFIER },
      };
      const context: ExecutionContext = {
        getHandler: () => handler,
        getClass: () => class Routes {},
        switchToHttp: () => ({ getRequest: () => request }),
      } as never;
      const reflector = new Reflector();
      const denials: Array<() => unknown> = [
        () => new LocalePolicyAdmissionGuard(reflector).canActivate(context),
        () =>
          new LocalePolicyCapabilityGuard(reflector, {
            organizationsWith: jest.fn().mockResolvedValue([]),
          } as never).canActivate(context),
        () =>
          new LocalePolicySafeguardingBoundaryGuard(reflector, {
            $transaction: (fn: (t: unknown) => unknown) =>
              fn({ audit_logs: { create: jest.fn() } }),
          } as never).canActivate(context),
      ];
      for (const deny of denials)
        await expect(Promise.resolve().then(deny)).rejects.toBeDefined();
      expect(warn).toHaveBeenCalledTimes(denials.length);
      for (const [message] of warn.mock.calls)
        for (const value of [TENANT, ACTOR, CASE, SUBJECT_IDENTIFIER])
          expect(String(message)).not.toContain(value);
    } finally {
      warn.mockRestore();
    }
  });
});
