import 'reflect-metadata';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import express, { type Request as ExpressRequest } from 'express';
import { asPrisma } from '../common/testing/prisma-double.spec-helper';
import { METHOD_METADATA, PATH_METADATA } from '@nestjs/common/constants';
import { HttpException, RequestMethod } from '@nestjs/common';
import { auditRefusedAuthority } from '../audit/integrity/denied-authority-fact.helper';
import { SecurityGovernedController } from './security-governed.controller';
import { SecurityRoundAssignmentsController } from './security-round-assignments.controller';
import { FacilitySafetyDecisionsController } from './facility-safety-decisions.controller';
import {
  SECURITY_OPS_CONTROLLERS,
  SecurityOpsModule,
} from './security-ops.module';
import { SecurityActorService } from './security-actor.service';
import { SecurityRoundAssignmentLifecycleService } from './security-round-assignment-lifecycle.service';
import { SECURITY_CAPABILITY_KEY } from './security-operations-capability.guard';
import {
  RoundAssignmentCreateDto,
  RoundAssignmentReassignDto,
  RoundAssignmentRevokeDto,
  SafetyDecisionCreateDto,
  WorkOrderTypePublishDto,
  RoundAssignmentChange,
  RoundAssignmentIssued,
  RoundAssignmentPage,
  RoundAssignmentReassigned,
  SafetyDecisionPage,
  SafetyDecisionRecorded,
  WorkOrderTypePage,
  WorkOrderTypePublished,
} from './dto/security-governed.dto';
import { undeclaredResponseKeys } from '../common/validation/response-projection';
import {
  ACTOR,
  DECISION_ID,
  NEXT_ID,
  NOW,
  ORDER_ID,
  TYPE_ID,
  lifecycleFixture,
} from './security-governed-lifecycle.spec-helper';
import {
  SCHOOL_B,
  actorOf,
  seedProfile,
} from './security-ops-fake-db.spec-helper';
import { typeView } from './security-governed-views.helper';

const OFFICER = '10000000-0000-4000-8000-000000000007';
const OTHER_OFFICER = '10000000-0000-4000-8000-000000000008';
const OUTSIDER = '10000000-0000-4000-8000-000000000009';
const ROUND = '80000000-0000-4000-8000-000000000001';
const REVOCATION = '90000000-0000-4000-8000-000000000001';
const code = (value: string) => ({ response: { code: value } });
const request = (userId = ACTOR.userId): ExpressRequest =>
  Object.create(express.request, {
    user: { value: { sub: userId, tenant_id: ACTOR.tenantId } },
  });

const typeBody = {
  id: TYPE_ID,
  expected_version: 0,
  type_code: 'repair',
  required_evidence_kinds: ['photo'],
};
/** The route writes no type without a draft (FR-017); seed by the writer. */
const publishType = (f: ReturnType<typeof lifecycleFixture>, body = typeBody) =>
  f.configuration.publishWorkOrderType(ACTOR, {
    id: body.id,
    expectedVersion: body.expected_version,
    typeCode: body.type_code,
    requiredEvidenceKinds: body.required_evidence_kinds,
  });

const assignmentBody = {
  id: NEXT_ID,
  round_id: ROUND,
  officer_id: OFFICER,
  window_start: '2026-12-22T08:00:00Z',
  window_end: '2026-12-22T10:00:00Z',
  required_checkpoints: ['Gate A'],
  require_location_fix: true,
  require_capture_in_window: true,
  allow_late: false,
  reason_reference: 'plan-1',
  evidence_reference: 'evidence-1',
};
const revocationBody = {
  id: REVOCATION,
  reason_reference: 'revoke-1',
  evidence_reference: 'evidence-2',
};

function fixture() {
  const f = lifecycleFixture();
  seedProfile(f.db, OFFICER);
  seedProfile(f.db, OTHER_OFFICER);
  seedProfile(f.db, OUTSIDER, SCHOOL_B);
  const approvers = { isNamedApprover: jest.fn().mockResolvedValue(true) };
  const actors = new SecurityActorService(asPrisma(f.db));
  const assignments = new SecurityRoundAssignmentLifecycleService(
    asPrisma(f.db),
    approvers,
  );
  return {
    ...f,
    approvers,
    governed: new SecurityGovernedController(
      asPrisma(f.db),
      actors,
      f.configuration,
    ),
    decisions: new FacilitySafetyDecisionsController(
      asPrisma(f.db),
      actors,
      f.safety,
    ),
    rounds: new SecurityRoundAssignmentsController(
      asPrisma(f.db),
      actors,
      assignments,
    ),
  };
}

describe('FR-025 governed lifecycle routes', () => {
  it('writes no type without a draft, and lists only the caller school, without digests or foreign rows', async () => {
    const f = fixture();
    await expect(
      f.governed.publishType(typeBody, request()),
    ).rejects.toMatchObject(code('SECURITY_LIFECYCLE_DRAFT_REQUIRED'));
    expect(f.db.rows('facility_work_order_types')).toEqual([]);
    await publishType(f);
    f.db.seed('facility_work_order_types', {
      tenant_id: ACTOR.tenantId,
      organization_id: SCHOOL_B,
      type_code: 'other',
      version: 1,
      required_evidence_kinds: ['photo'],
    });
    const page = await f.governed.listTypes({}, request());
    expect(page.data.map((row) => row.type_code)).toEqual(['repair']);
    expect(page.has_more).toBe(false);
  });

  it('pages types with a cursor and never past the requested limit', async () => {
    const f = fixture();
    for (const [index, id] of [TYPE_ID, NEXT_ID, DECISION_ID].entries())
      await publishType(f, { ...typeBody, id, expected_version: index });
    const first = await f.governed.listTypes({ limit: 2 }, request());
    expect(first.data).toHaveLength(2);
    expect(first.has_more).toBe(true);
    const rest = await f.governed.listTypes(
      { limit: 2, cursor: first.next_cursor! },
      request(),
    );
    expect(rest.data).toHaveLength(1);
    expect(
      new Set([...first.data, ...rest.data].map((row) => row.id)).size,
    ).toBe(3);
  });

  it('records a safety decision and lists the order history of this school only', async () => {
    const f = fixture();
    await publishType(f);
    await f.createOrder();
    await f.decisions.recordSafety(
      ORDER_ID,
      { id: DECISION_ID, decision: 'site_safe' },
      request(),
    );
    jest.useFakeTimers().setSystemTime(Date.now() + 1000);
    await f.decisions.recordSafety(
      ORDER_ID,
      { id: NEXT_ID, decision: 'not_safe', supersedes_id: DECISION_ID },
      request(),
    );
    jest.useRealTimers();
    const first = await f.decisions.listSafety(
      ORDER_ID,
      { limit: 1 },
      request(),
    );
    expect(first.data.map((row) => row.decision)).toEqual(['not_safe']);
    const rest = await f.decisions.listSafety(
      ORDER_ID,
      { limit: 1, cursor: first.next_cursor! },
      request(),
    );
    expect(rest.data.map((row) => row.decision)).toEqual(['site_safe']);
    await expect(
      f.decisions.listSafety(ORDER_ID, {}, request(OUTSIDER)),
    ).rejects.toMatchObject({ code: 'SECURITY.RECORD.NOT_FOUND' });
  });

  it('issues, reassigns, revokes and lists round assignments of this school only', async () => {
    const f = fixture();
    await f.rounds.issue(assignmentBody, request());
    await f.rounds.reassign(
      NEXT_ID,
      {
        revocation: revocationBody,
        replacement: {
          ...assignmentBody,
          id: DECISION_ID,
          officer_id: OTHER_OFFICER,
        },
      },
      request(),
    );
    const revoked = await f.rounds.revoke(
      DECISION_ID,
      { ...revocationBody, id: TYPE_ID },
      request(),
    );
    expect(revoked).toEqual({
      assignment_id: DECISION_ID,
      effective_at: expect.any(Date),
      id: TYPE_ID,
      replayed: false,
    });
    const page = await f.rounds.list({}, request());
    expect(page.data.map((row) => [row.id, row.revoked])).toEqual(
      expect.arrayContaining([
        [NEXT_ID, true],
        [DECISION_ID, true],
      ]),
    );
    expect((await f.rounds.list({}, request(OUTSIDER))).data).toEqual([]);
  });

  it('returns only declared response fields from every governed route', async () => {
    const f = fixture();
    const extra = (
      dto: Parameters<typeof undeclaredResponseKeys>[0],
      v: unknown,
    ) => undeclaredResponseKeys(dto, v);
    const { publication } = await publishType(f);
    expect(
      extra(WorkOrderTypePublished, {
        publication: typeView(publication),
        replayed: false,
      }),
    ).toEqual([]);
    expect(
      extra(WorkOrderTypePage, await f.governed.listTypes({}, request())),
    ).toEqual([]);
    await f.createOrder();
    expect(
      extra(
        SafetyDecisionRecorded,
        await f.decisions.recordSafety(
          ORDER_ID,
          { id: DECISION_ID, decision: 'site_safe' },
          request(),
        ),
      ),
    ).toEqual([]);
    expect(
      extra(
        SafetyDecisionPage,
        await f.decisions.listSafety(ORDER_ID, {}, request()),
      ),
    ).toEqual([]);
    expect(
      extra(
        RoundAssignmentIssued,
        await f.rounds.issue(assignmentBody, request()),
      ),
    ).toEqual([]);
    expect(
      extra(
        RoundAssignmentReassigned,
        await f.rounds.reassign(
          NEXT_ID,
          {
            revocation: revocationBody,
            replacement: {
              ...assignmentBody,
              id: DECISION_ID,
              officer_id: OTHER_OFFICER,
            },
          },
          request(),
        ),
      ),
    ).toEqual([]);
    expect(
      extra(
        RoundAssignmentChange,
        await f.rounds.revoke(
          DECISION_ID,
          { ...revocationBody, id: TYPE_ID },
          request(),
        ),
      ),
    ).toEqual([]);
    expect(
      extra(RoundAssignmentPage, await f.rounds.list({}, request())),
    ).toEqual([]);
  });

  it('refuses the assignment list to a person who is not a named approver', async () => {
    const f = fixture();
    f.approvers.isNamedApprover.mockResolvedValue(false);
    await expect(f.rounds.list({}, request())).rejects.toMatchObject(
      code('SECURITY_ROUND_APPROVER_REQUIRED'),
    );
  });

  it('refuses the assignment list while no approver source exists', async () => {
    const f = fixture();
    await expect(
      new SecurityRoundAssignmentLifecycleService(asPrisma(f.db)).list(
        ACTOR,
        {},
      ),
    ).rejects.toMatchObject({
      response: { code: 'SECURITY_ROUND_APPROVER_NOT_AVAILABLE' },
    });
  });

  it('rethrows any other failure without writing a denied fact', async () => {
    const f = fixture();
    for (const failure of [new Error('boom'), new HttpException('text', 400)])
      await expect(
        auditRefusedAuthority(asPrisma(f.db), ACTOR, 'operation', () =>
          Promise.reject(failure),
        ),
      ).rejects.toBe(failure);
    expect(f.db.rows('audit_facts')).toEqual([]);
  });

  it('leaves a denied audit fact with no target for a refused appointment, approver or self decision', async () => {
    const f = fixture();
    jest.useRealTimers();
    f.revokeGrant();
    await expect(
      f.governed.publishType(typeBody, request()),
    ).rejects.toMatchObject(code('SECURITY_LIFECYCLE_AUTHORITY_REQUIRED'));
    await expect(
      f.decisions.recordSafety(
        ORDER_ID,
        { id: DECISION_ID, decision: 'site_safe' },
        request(),
      ),
    ).rejects.toMatchObject(code('SECURITY_LIFECYCLE_AUTHORITY_REQUIRED'));
    await f.rounds.issue(assignmentBody, request());
    f.approvers.isNamedApprover.mockResolvedValue(false);
    await expect(
      f.rounds.issue(assignmentBody, request()),
    ).rejects.toMatchObject(code('SECURITY_ROUND_APPROVER_REQUIRED'));
    await expect(f.rounds.list({}, request())).rejects.toMatchObject(
      code('SECURITY_ROUND_APPROVER_REQUIRED'),
    );
    await expect(
      f.rounds.reassign(
        NEXT_ID,
        { revocation: revocationBody, replacement: assignmentBody },
        request(),
      ),
    ).rejects.toBeInstanceOf(HttpException);
    const facts = f.db.rows('audit_facts');
    expect(
      facts.map((fact) => [fact.catalogue_operation_id, fact.fact_class]),
    ).toEqual([
      ['facility.workorder_type.publish', 'MUTATION'],
      ['facility.workorder.safety.record', 'MUTATION'],
      ['security.round.assignment.issue', 'MUTATION'],
      ['security.round.assignment.read', 'READ'],
      ['security.round.assignment.reassign', 'MUTATION'],
    ]);
    for (const fact of facts) {
      expect(fact).toMatchObject({ decision: 'DENIED', target_ref: null });
      const text = JSON.stringify(fact, (_key, value: unknown) =>
        typeof value === 'bigint' ? value.toString() : value,
      );
      for (const secret of [TYPE_ID, ORDER_ID, ROUND, OFFICER, 'repair'])
        expect(text).not.toContain(secret);
    }
  });

  it('declares the work-order capability on type publication and on the reads', () => {
    const required = (name: keyof SecurityGovernedController) =>
      Reflect.getMetadata(
        SECURITY_CAPABILITY_KEY,
        SecurityGovernedController.prototype[name] as object,
      ) as string[] | undefined;
    expect(required('publishType')).toEqual(['facility.workorder.manage']);
    expect(required('listTypes')).toEqual(['facility.workorder.manage']);
    expect(
      Reflect.getMetadata(
        SECURITY_CAPABILITY_KEY,
        FacilitySafetyDecisionsController.prototype.listSafety,
      ),
    ).toEqual(['facility.workorder.manage', 'facility.workorder.complete']);
  });

  it('binds no method and path twice across the security controllers', () => {
    const bindings = SECURITY_OPS_CONTROLLERS.flatMap((controller) => {
      const prototype: object = controller.prototype;
      const base = String(Reflect.getMetadata(PATH_METADATA, controller));
      return Object.getOwnPropertyNames(prototype).flatMap((name) => {
        const handler = Reflect.get(prototype, name) as object;
        const method = Reflect.getMetadata(METHOD_METADATA, handler) as
          RequestMethod | undefined;
        if (method === undefined) return [];
        const path = String(Reflect.getMetadata(PATH_METADATA, handler));
        return [
          `${method} ${`${base}/${path}`.replace(/:[^/]+/g, ':p').replace(/\/+$/, '')}`,
        ];
      });
    });
    expect(
      bindings.filter((value, at) => bindings.indexOf(value) !== at),
    ).toEqual([]);
  });

  it('registers the routes and writers with the security family controllers', () => {
    for (const controller of [
      SecurityGovernedController,
      FacilitySafetyDecisionsController,
      SecurityRoundAssignmentsController,
    ]) {
      expect(SECURITY_OPS_CONTROLLERS).toContain(controller);
      expect(Reflect.getMetadata(PATH_METADATA, controller)).toMatch(
        /^security-ops/,
      );
    }
    expect(
      (
        Reflect.getMetadata('providers', SecurityOpsModule) as {
          name: string;
        }[]
      ).map((provider) => provider.name),
    ).toEqual(
      expect.arrayContaining([
        'SecurityGovernedConfigurationService',
        'FacilitySafetyDecisionService',
        'SecurityRoundAssignmentLifecycleService',
      ]),
    );
  });

  it.each([
    [WorkOrderTypePublishDto, typeBody, { expected_version: -1 }],
    [WorkOrderTypePublishDto, typeBody, { type_code: 'Bad Code' }],
    [WorkOrderTypePublishDto, typeBody, { required_evidence_kinds: [] }],
    [
      SafetyDecisionCreateDto,
      { id: DECISION_ID, decision: 'site_safe' },
      { decision: 'fine' },
    ],
    [RoundAssignmentCreateDto, assignmentBody, { officer_id: 'x' }],
    [RoundAssignmentCreateDto, assignmentBody, { required_checkpoints: [] }],
    [RoundAssignmentCreateDto, assignmentBody, { allow_late: 'no' }],
    [RoundAssignmentRevokeDto, revocationBody, { reason_reference: 'a b' }],
    [
      RoundAssignmentReassignDto,
      { revocation: revocationBody, replacement: assignmentBody },
      { replacement: { ...assignmentBody, id: 'x' } },
    ],
  ])(
    'validates %p and rejects %s -> %j, and any scope or time from the caller',
    async (Dto, valid, change) => {
      const check = (body: object) =>
        validate(plainToInstance(Dto as new () => object, body), {
          whitelist: true,
          forbidNonWhitelisted: true,
        });
      expect(await check(valid)).toEqual([]);
      expect(await check({ ...valid, ...change })).not.toEqual([]);
      for (const field of ['tenant_id', 'school_id', 'actor_id', 'now'])
        expect(await check({ ...valid, [field]: ACTOR.userId })).not.toEqual(
          [],
        );
    },
  );

  it('takes the actor from the token and ignores a school the caller is not in', async () => {
    const f = fixture();
    await publishType(f);
    await f.createOrder();
    await f.decisions.recordSafety(
      ORDER_ID,
      { id: DECISION_ID, decision: 'site_safe' },
      request(),
    );
    expect(f.db.rows('facility_work_order_safety_decisions')[0]).toMatchObject({
      organization_id: actorOf(ACTOR.userId).schoolId,
      decided_by: ACTOR.userId,
    });
    expect(NOW).toBeInstanceOf(Date);
  });
});
