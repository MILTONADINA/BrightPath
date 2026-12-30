/**
 * Feature 30 FR-070 / FR-071: each research route that asserts a school-named
 * capability, over HTTP through the university module's own providers and
 * guards. Replaced: the database, authentication and the tertiary release
 * fence (FR-047).
 */
import { Logger, type INestApplication } from '@nestjs/common';
import { GUARDS_METADATA, METHOD_METADATA } from '@nestjs/common/constants';
import { randomUUID } from 'node:crypto';
import request from 'supertest';
import {
  APPOINTMENT,
  APPROVAL,
  DATA_GRANT,
  EXAMINER,
  INTERVAL,
  PROJECT,
  SIBLING_PROJECT,
  SUPERVISOR,
  WITHOUT_IT,
  alsoInSibling,
  approvalBody,
  campus,
  leaveSchool,
  name,
  universityOver,
  type Campus,
} from '../auth/role-grants/testing/authority-source.school-nomination.spec-helper';
import { SKIP_ROLES_KEY } from '../auth/skip-roles.decorator';
import {
  ADMIN,
  END,
  FOREIGN,
  OTHER,
  PERSON,
  SCHOOL,
  SIBLING,
  TENANT,
} from '../approver-grants/approver-grants.spec-helper';
import { RELEASE_CATALOGUE_ENTRIES } from '../release-catalogue/release-catalogue.entries';
import { ResearchSchoolScopeGuard } from './research-school-scope.guard';
import { UniversityModule } from './university.module';

jest.mock('../common/family-route-admission.helper', () => ({
  ...jest.requireActual<object>('../common/family-route-admission.helper'),
  assertFamilyRouteAdmitted: jest.fn(),
}));
jest.setTimeout(300_000);

const BASE = `/university/research/${PROJECT}`;
const REFUSED = [
  403,
  expect.objectContaining({ code: 'RESEARCH.AUTHORITY.MISSING' }),
];

interface Act {
  act: string;
  /** FR-098: the catalogue operation that binds the route. */
  operation: string;
  family: string;
  path: string;
  /** Absent for a read. */
  body?: () => object;
  outcome: object;
  /** Rows the act would write or change, compared before and after. */
  state: keyof Campus['research'];
  arrange?: (at: Campus) => void;
}

const ETHICS_FAMILY = 'university.research_ethics_approval';
const SUPERVISOR_FAMILY = 'university.research_supervisor_assignment';
const EXAMINER_FAMILY = 'university.research_examiner_appointment';
const RESULT_FAMILY = 'university.research_result_issue';
const GRANT_FAMILY = 'university.research_data_grant_issue';

const intent = () => ({ intent_id: randomUUID() });

const ACTS: Act[] = [
  {
    act: 'records an ethics approval',
    operation: 'university.research_ethics_approval.record',
    family: ETHICS_FAMILY,
    path: `${BASE}/ethics-approvals`,
    body: approvalBody,
    outcome: { project_id: PROJECT, state: 'active' },
    state: 'research_ethics_approvals',
  },
  {
    act: 'revokes an ethics approval',
    operation: 'university.research_ethics_approval.revoke',
    family: ETHICS_FAMILY,
    path: `${BASE}/ethics-approvals/${APPROVAL}/revoke`,
    body: intent,
    outcome: { id: APPROVAL, state: 'revoked' },
    state: 'research_ethics_approvals',
    arrange: (at) => at.open(),
  },
  {
    act: 'assigns a supervisor',
    operation: 'university.research_supervisor_assignment.record',
    family: SUPERVISOR_FAMILY,
    path: `${BASE}/supervisors`,
    body: () => ({
      ...intent(),
      supervisor_id: SUPERVISOR,
      role: 'supervisor',
      proposal_version: 1,
      reason: 'Appointed by the school',
    }),
    outcome: { supervisor_id: SUPERVISOR },
    state: 'supervisor_assignments',
  },
  {
    act: "reads a supervisor's capacity",
    operation: 'university.research_supervision_capacity.read',
    family: SUPERVISOR_FAMILY,
    path: `${BASE}/supervision-capacity?supervisor_id=${SUPERVISOR}`,
    outcome: { project_id: PROJECT, supervisor_id: SUPERVISOR },
    state: 'supervisor_assignments',
  },
  {
    act: 'issues a research result',
    operation: 'university.research_result.issue',
    family: RESULT_FAMILY,
    path: `${BASE}/results`,
    body: () => ({
      ...intent(),
      outcome_label: 'Pass',
      reasons: [{ text: 'Criteria met', source_ref: 'examination-1' }],
    }),
    outcome: { version: 1 },
    state: 'research_results',
  },
  {
    act: 'appoints an examiner',
    operation: 'university.research_examiner_appointment.record',
    family: EXAMINER_FAMILY,
    path: `${BASE}/examiners`,
    body: () => ({ ...intent(), examiner_id: EXAMINER, external: false }),
    outcome: { external: false },
    state: 'examiner_appointments',
  },
  {
    act: 'records a review receipt',
    operation: 'university.research_review_receipt.record',
    family: EXAMINER_FAMILY,
    path: `${BASE}/examiners/${APPOINTMENT}/receipts`,
    body: () => ({
      ...intent(),
      due_at: END.toISOString(),
      receipt_received: true,
      viva_recorded: false,
    }),
    outcome: { appointment_id: APPOINTMENT },
    state: 'research_review_receipts',
  },
  {
    act: 'reads a review state',
    operation: 'university.research_review_state.read',
    family: EXAMINER_FAMILY,
    path: `${BASE}/examiners/${APPOINTMENT}/review-state`,
    outcome: { appointment_id: APPOINTMENT },
    state: 'research_review_receipts',
  },
  {
    act: 'records a defence',
    operation: 'university.research_defence.record',
    family: EXAMINER_FAMILY,
    path: `${BASE}/defences`,
    body: () => ({
      ...intent(),
      defence_interval_id: INTERVAL,
      attendance: 'attended',
      accommodation: 'none',
      vocabulary_version: 'v1',
    }),
    outcome: { attendance: 'attended' },
    state: 'research_defence_records',
  },
  {
    act: 'issues a data grant',
    operation: 'university.research_data_grant.issue',
    family: GRANT_FAMILY,
    path: `${BASE}/grants`,
    body: () => ({
      ...intent(),
      holder_user_id: OTHER,
      purpose: 'participant_data',
      valid_to: END.toISOString(),
    }),
    outcome: { holder_user_id: OTHER, purpose: 'participant_data' },
    state: 'research_data_grants',
  },
  {
    act: 'revokes a data grant',
    operation: 'university.research_data_grant.revoke',
    family: GRANT_FAMILY,
    path: `${BASE}/grants/${DATA_GRANT}/revoke`,
    body: intent,
    outcome: { id: DATA_GRANT, active: false },
    state: 'research_data_grants',
    arrange: (at) => {
      at.research.research_data_grants.rows.push({
        id: DATA_GRANT,
        tenant_id: TENANT,
        organization_id: SCHOOL,
        project_id: PROJECT,
        holder_user_id: OTHER,
        purpose: 'participant_data',
        active: true,
        revoked_at: null,
        valid_to: END,
      });
    },
  },
];

describe('research capability routes (feature 30 FR-070, FR-071)', () => {
  let app: INestApplication | undefined;
  let at: Campus;

  beforeAll(() => {
    jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
  });
  beforeEach(() => {
    at = campus();
  });
  afterEach(async () => {
    await app?.close();
    app = undefined;
  });
  afterAll(() => jest.restoreAllMocks());

  const send = async (
    path: string,
    body?: () => object,
    caller = PERSON,
    tenant = TENANT,
    session: { actorSub?: string } = {},
  ) => {
    app = await universityOver(at, caller, tenant, session);
    const server = app.getHttpServer() as Parameters<typeof request>[0];
    const response = body
      ? await request(server).post(path).send(body())
      : await request(server).get(path);
    return [response.status, response.body as object] as const;
  };
  const rows = (state: Act['state']) =>
    at.research[state].rows.map((row) => ({ ...row }));

  describe.each(ACTS)(
    'AS-R5 $act',
    ({ operation, family, path, body, outcome, state, arrange }) => {
      beforeEach(() => arrange?.(at));

      it('AS-R6-AC1 admits a named holder of the school', async () => {
        await name(at, PERSON, family);
        await expect(send(path, body)).resolves.toEqual([
          body ? 201 : 200,
          expect.objectContaining(outcome),
        ]);
      });

      it('refuses a member of the school who was not named', async () => {
        const before = rows(state);
        await expect(send(path, body)).resolves.toEqual(REFUSED);
        expect(rows(state)).toEqual(before);
      });

      it('AS-R10-AC1 is bound by its own catalogue row', () => {
        const route = path.split('?')[0];
        const bound = RELEASE_CATALOGUE_ENTRIES.filter((entry) => {
          const [method, pattern] = entry.binding.split(' ');
          return (
            method === (body ? 'POST' : 'GET') &&
            new RegExp(`^${pattern.replace(/:[A-Za-z]+/g, '[^/]+')}$`).test(
              `/api/v1${route}`,
            )
          );
        });
        expect(bound.map((entry) => entry.catalogue_operation_id)).toEqual([
          operation,
        ]);
        expect(bound[0]?.boot_rule).toBeUndefined();
      });

      it('AS-R10-AC2 refuses a person named at a sibling school only', async () => {
        alsoInSibling(at, PERSON);
        await name(at, PERSON, family, SIBLING);
        const before = rows(state);
        await expect(send(path, body)).resolves.toEqual(REFUSED);
        expect(rows(state)).toEqual(before);
      });

      it('AS-R10-AC2 refuses a support session of a named holder', async () => {
        await name(at, PERSON, family);
        const before = rows(state);
        await expect(
          send(path, body, PERSON, TENANT, { actorSub: ADMIN }),
        ).resolves.toEqual([
          403,
          expect.objectContaining({ code: 'AUTH.IMPERSONATION.DENIED' }),
        ]);
        expect(rows(state)).toEqual(before);
      });
    },
  );

  describe.each(ACTS.filter((row) => row.family === GRANT_FAMILY))(
    'AS-R10-AC3 $act',
    ({ family, path, body, state, arrange }) => {
      it('refuses a named holder with no granting role label', async () => {
        arrange?.(at);
        at.db.user_roles.rows.forEach((row) => {
          if (row.user_id === PERSON) row.role = 'lecturer';
        });
        await name(at, PERSON, family);
        const before = rows(state);
        const [status] = await send(path, body);
        expect(status).toBe(403);
        expect(rows(state)).toEqual(before);
      });
    },
  );

  const ethics = `${BASE}/ethics-approvals`;
  describe.each(WITHOUT_IT)('AS-R5-AC2 %s', (_case, arrange) => {
    it('records no ethics approval over HTTP', async () => {
      await arrange(at);
      const [status] = await send(ethics, approvalBody);
      expect(status).toBe(403);
      expect(at.approvals).toEqual([]);
    });
  });

  describe('AS-R6-AC2 the school rows only narrow', () => {
    /** A recorded grant: authority that needs no school membership. */
    const granted = (organization_id: string) =>
      at.research.research_capability_grants.rows.push({
        tenant_id: TENANT,
        user_id: PERSON,
        organization_id,
        capability: 'research.ethics.approve',
        valid_from: new Date('2020-01-01T00:00:00Z'),
        valid_to: null,
        revoked_at: null,
      });

    it('admits a recorded grant in a school the caller has a row in', async () => {
      granted(SCHOOL);
      const [status] = await send(ethics, approvalBody);
      expect(status).toBe(201);
    });

    it("does not reach another school's project", async () => {
      await name(at, PERSON, ETHICS_FAMILY);
      granted(SIBLING);
      const [status] = await send(
        `/university/research/${SIBLING_PROJECT}/ethics-approvals`,
        approvalBody,
      );
      expect(status).toBe(404);
      expect(at.approvals).toEqual([]);
    });

    it("does not reach another tenant's project", async () => {
      await name(at, PERSON, ETHICS_FAMILY);
      granted(SCHOOL);
      at.db.profiles.rows.splice(
        at.db.profiles.rows.findIndex((row) => row.id === PERSON),
        1,
        { id: PERSON, tenant_id: FOREIGN, status: 'active' },
      );
      at.db.user_roles.rows.push({
        user_id: PERSON,
        tenant_id: FOREIGN,
        organization_id: SCHOOL,
        role: 'registrar',
      });
      const [status] = await send(ethics, approvalBody, PERSON, FOREIGN);
      expect(status).toBe(404);
      expect(at.approvals).toEqual([]);
    });

    it('refuses a caller whose role row has ended', async () => {
      granted(SCHOOL);
      leaveSchool(at, PERSON);
      const [status] = await send(ethics, approvalBody);
      expect(status).toBe(403);
      expect(at.approvals).toEqual([]);
    });

    it('refuses a disabled account', async () => {
      granted(SCHOOL);
      at.db.profiles.rows.forEach((row) => {
        if (row.id === PERSON) row.status = 'suspended';
      });
      const [status] = await send(ethics, approvalBody);
      expect(status).toBe(401);
      expect(at.approvals).toEqual([]);
    });
  });

  it('AS-R6-AC3 every research handler that skips the role list is guarded', () => {
    const controllers = (
      Reflect.getMetadata('controllers', UniversityModule) as {
        name: string;
        prototype: object;
      }[]
    ).filter((type) => type.name.startsWith('UniversityResearch'));
    const skipping = controllers.flatMap((type) =>
      Object.getOwnPropertyNames(type.prototype).flatMap((method) => {
        const handler = Object.getOwnPropertyDescriptor(type.prototype, method)
          ?.value as object;
        if (
          method === 'constructor' ||
          Reflect.getMetadata(METHOD_METADATA, handler) === undefined ||
          Reflect.getMetadata(SKIP_ROLES_KEY, handler) !== true
        )
          return [];
        const guards =
          (Reflect.getMetadata(GUARDS_METADATA, handler) as unknown[]) ?? [];
        return [
          {
            route: `${type.name}.${method}`,
            guarded: guards.includes(ResearchSchoolScopeGuard),
          },
        ];
      }),
    );
    expect(skipping).toHaveLength(15);
    expect(skipping.filter((row) => !row.guarded)).toEqual([]);
  });
});
