import { Controller, Get, type INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import {
  StoredAlumniDmCapabilityGrants,
  StoredAlumniEventGrantSource,
  StoredAlumniOecGrantResolver,
  storedAlumniJobsCapability,
} from '../../alumni/alumni-stored-grant.sources';
import { StoredCommCapabilityGrants } from '../../communication/outbox/comm-stored-grants';
import { ACTIVITY_CAPABILITIES } from '../../common/capabilities/activities.capabilities';
import { ALUMNI_DM_CAPABILITIES } from '../../common/capabilities/alumni-directory-mentorship.capabilities';
import { ALUMNI_EVENT_CAPABILITIES } from '../../common/capabilities/alumni-events.capabilities';
import { ALUMNI_JOBS_COMMUNITY_CAPABILITIES } from '../../common/capabilities/alumni-jobs-community.capabilities';
import { ALUMNI_OEC_CAPABILITIES } from '../../common/capabilities/alumni-onboarding-events-contribution.capabilities';
import { COMMUNICATION_CAPABILITIES } from '../../common/capabilities/communication.capabilities';
import { COUNSELING_CAPABILITIES } from '../../common/capabilities/counseling.capabilities';
import { ALL_ICT_CAPABILITIES } from '../../common/capabilities/ict-support.capabilities';
import { PAYROLL_CAPABILITIES } from '../../common/capabilities/payroll.capabilities';
import { RECRUITMENT_CAPABILITIES } from '../../common/capabilities/recruitment.capabilities';
import { TVET_PLACEMENT_CAPABILITIES } from '../../common/capabilities/tvet-placement.capabilities';
import { UNIVERSITY_EXAM_CAPABILITIES } from '../../common/capabilities/university-exam.capabilities';
import { WORK_LEAVE_CAPABILITIES } from '../../common/capabilities/work-and-leave.capabilities';
import { ErrorCode } from '../../common/errors/error-codes';
import { CounselingCapabilityService } from '../../counseling/counseling-capability.service';
import type { PrismaService } from '../../prisma/prisma.service';
import { assertPlacementCapability } from '../../tvet/tvet-placement-capability.guard';
import { StoredPlacementGrantSource } from '../../tvet/tvet-stored-placement-grants.helper';
import * as snapshots from '../request-authorization-snapshot.helper';
import {
  capabilitiesHeldAt,
  holdsCapability,
  schoolsWhereCapabilityHeld,
} from './school-capability-holding.helper';
import { SCHOOL_CAPABILITIES } from './school-capability.catalogue';
import {
  carryRequest,
  SessionSecondFactorModule,
} from './session-second-factor';

/**
 * INV-AUTHZ-610: every capability that takes a second factor is refused without
 * this session's proof, with the step-up code, and admitted with it, by every
 * stored reader. A new catalogue id is in the table by being in the catalogue.
 */
const TENANT = 'tenant-a';
const SCHOOL = 'school-a';
const PERSON = 'person-a';

const REQUIRED = Object.keys(SCHOOL_CAPABILITIES).filter(
  (id) => SCHOOL_CAPABILITIES[id].mfa !== 'NONE',
);
const among = (vocabulary: object): string[] => {
  const ids = new Set<unknown>(Object.values(vocabulary));
  return REQUIRED.filter((id) => ids.has(id));
};

/** A live staff member of the school holding one named grant of `id`. */
function holding(id: string): PrismaService {
  const grant = {
    id: 'grant-1',
    organization_id: SCHOOL,
    role: null,
    operations: [id],
    mfa_condition: 'REQUIRED',
  };
  return {
    organizations: { findFirst: () => Promise.resolve({ id: SCHOOL }) },
    profiles: {
      findFirst: () => Promise.resolve({ status: 'active', archived_at: null }),
    },
    access_grants: { findMany: () => Promise.resolve([grant]) },
    access_grant_revocations: { findMany: () => Promise.resolve([]) },
  } as unknown as PrismaService;
}

/** Admitted or not; a step-up refusal is thrown. */
type Reader = (prisma: PrismaService, id: never) => Promise<boolean>;

const counselling = (prisma: PrismaService) =>
  new CounselingCapabilityService(prisma);

/** Each reader that answers for one asked id, and the ids it is asked. */
const ASKING: ReadonlyArray<[string, string[], Reader]> = [
  [
    'the shared reader',
    REQUIRED,
    (p, id) => holdsCapability(TENANT, SCHOOL, id, PERSON, new Date(), p),
  ],
  [
    'the shared school list',
    REQUIRED,
    async (p, id) =>
      (await schoolsWhereCapabilityHeld(TENANT, id, PERSON, new Date(), p))
        .length > 0,
  ],
  [
    'placement',
    among(TVET_PLACEMENT_CAPABILITIES),
    async (p, id) => {
      await assertPlacementCapability(
        new StoredPlacementGrantSource(p),
        { tenantId: TENANT, actorId: PERSON, organizationId: SCHOOL },
        id,
      );
      return true;
    },
  ],
  [
    'counselling lists',
    among(COUNSELING_CAPABILITIES),
    async (p, id) =>
      (await counselling(p).organizationsWith(TENANT, PERSON, id)).length > 0,
  ],
  [
    'communication',
    among(COMMUNICATION_CAPABILITIES),
    (p, id) =>
      new StoredCommCapabilityGrants(p).isGranted({
        tenantId: TENANT,
        organizationId: SCHOOL,
        actorId: PERSON,
        capability: id,
      }),
  ],
  [
    'alumni events',
    among(ALUMNI_EVENT_CAPABILITIES),
    async (p, id) =>
      (
        await new StoredAlumniEventGrantSource(p).schoolsHolding({
          tenantId: TENANT,
          principalId: PERSON,
          capability: id,
        })
      ).length > 0,
  ],
  [
    'alumni directory and mentorship',
    among(ALUMNI_DM_CAPABILITIES),
    async (p, id) =>
      (await new StoredAlumniDmCapabilityGrants(p).grantedOrganizationId(
        TENANT,
        PERSON,
        id,
      )) === SCHOOL,
  ],
  [
    'alumni jobs',
    among(ALUMNI_JOBS_COMMUNITY_CAPABILITIES),
    (p, id) => storedAlumniJobsCapability(p)(TENANT, PERSON, SCHOOL, id),
  ],
];

/** Readers that answer a list: an id that needs the factor is left out. */
const LISTING: ReadonlyArray<[string, string[], Reader]> = [
  [
    'held at a school',
    REQUIRED,
    async (p, id) =>
      (
        await capabilitiesHeldAt(TENANT, SCHOOL, PERSON, new Date(), p)
      ).includes(id),
  ],
  [
    'counselling by record (FR-007 hides the record)',
    among(COUNSELING_CAPABILITIES),
    (p, id) => counselling(p).has(TENANT, SCHOOL, PERSON, id),
  ],
  [
    'alumni onboarding and contribution',
    among(ALUMNI_OEC_CAPABILITIES),
    async (p, id) =>
      (
        await new StoredAlumniOecGrantResolver(p).capabilitiesFor({
          tenantId: TENANT,
          organizationId: SCHOOL,
          userId: PERSON,
        })
      ).has(id),
  ],
];

/**
 * No module reader knows these: they are in the vocabulary of a module port
 * that is bound to deny all (university exams, activities, work and leave, ICT
 * administration, payroll, recruitment). The shared reader above still answers
 * for them.
 */
const NO_MODULE_READER: readonly string[] = [
  'EXAM_ACCOMMODATION_DECIDE',
  'EXAM_CONFIG_ADMINISTER',
  'EXAM_ELIGIBILITY_DECIDE',
  'EXAM_INTEGRITY_DECIDE',
  'EXAM_PERIOD_ADMINISTER',
  'EXAM_REGISTRATION_DECIDE',
  'EXAM_RESULT_MODERATE',
  'EXAM_RESULT_PUBLISH',
  'EXAM_RESULT_RECORD',
  'EXAM_SCHEDULE_PUBLISH',
  'EXAM_SEAT_PLAN_PUBLISH',
  'activity.media.publish',
  'activity.media.withdraw',
  'activity.recognition.publish',
  'activity.recognition.withdraw',
  'employment.relationship.record',
  'employment.schedule.publish',
  'employment.terms.change',
  'employment.terms.notice',
  'employment.timesheet.approve',
  'ict.integration.apply',
  'ict.integration.propose',
  'ict.integration.review',
  'ict.service.write',
  'payroll.approve',
  'payroll.export',
  'payroll.input.admit',
  'payroll.payment.initiate',
  'payroll.prepare',
  'payroll.reconcile',
  'payroll.recovery',
  'recruitment.conversion.complete',
  'recruitment.decision.record',
  'recruitment.offer.issue',
  'recruitment.offer.withdraw',
  'recruitment.policy.manage',
  'recruitment.protected-evidence.read',
  'recruitment.requisition.publish',
];

function inSession<T>(
  read: () => Promise<T>,
  proven: boolean,
  user: object = { sub: PERSON },
): Promise<T> {
  jest.spyOn(snapshots, 'requireRequestSnapshot').mockReturnValue({
    subjectId: (user as { sub: string }).sub,
    mfa: { sessionProven: proven },
  } as never);
  return new Promise((resolve, reject) =>
    carryRequest({ user }, null, () => void read().then(resolve, reject)),
  );
}

const STEP_UP = { code: ErrorCode.SECURITY_STEP_UP_REQUIRED };

describe('INV-AUTHZ-610 the second factor of the session, per reader', () => {
  afterEach(() => jest.restoreAllMocks());

  describe.each(ASKING)('%s', (_name, ids, read) => {
    it.each(ids)(
      '%s: step-up without the factor, admitted with it',
      async (id) => {
        const ask = () => read(holding(id), id as never);
        await expect(inSession(ask, false)).rejects.toMatchObject(STEP_UP);
        await expect(inSession(ask, true)).resolves.toBe(true);
      },
    );
  });

  describe.each(LISTING)('%s', (_name, ids, read) => {
    it.each(ids)('%s: held only with the factor', async (id) => {
      const ask = () => read(holding(id), id as never);
      await expect(inSession(ask, false)).resolves.toBe(false);
      await expect(inSession(ask, true)).resolves.toBe(true);
    });
  });

  it('names the ids no module reader knows', () => {
    const unread = [
      ...among(ACTIVITY_CAPABILITIES),
      ...among(ALL_ICT_CAPABILITIES),
      ...among(PAYROLL_CAPABILITIES),
      ...among(RECRUITMENT_CAPABILITIES),
      ...among(UNIVERSITY_EXAM_CAPABILITIES),
      ...among(WORK_LEAVE_CAPABILITIES),
    ];
    expect([...new Set(unread)].sort()).toEqual(NO_MODULE_READER);
  });

  const one = REQUIRED[0];
  it.each(['false', 'true', 1, null])(
    'rejects explicit non-boolean proof %p even in a proven session',
    async (proof) => {
      const read = () =>
        Reflect.apply(holdsCapability, undefined, [
          TENANT,
          SCHOOL,
          one,
          PERSON,
          new Date(),
          holding(one),
          proof,
        ]);
      await expect(inSession(read, true)).rejects.toMatchObject(STEP_UP);
    },
  );
  const ask = () =>
    holdsCapability(TENANT, SCHOOL, one, PERSON, new Date(), holding(one));

  it.each<[string, object]>([
    ['the session of another person', { sub: 'person-b' }],
    ['an impersonated session', { sub: PERSON, impersonationSessionId: 's' }],
  ])('takes no factor from %s', async (_case, user) => {
    await expect(inSession(ask, true, user)).rejects.toMatchObject(STEP_UP);
  });

  it('takes no factor outside a request', async () => {
    await expect(ask()).rejects.toMatchObject(STEP_UP);
  });

  it('carries the request of a real HTTP call to the reader', async () => {
    @Controller('probe')
    class Probe {
      @Get()
      read() {
        return ask().then((held) => ({ held }));
      }
    }
    const built = await Test.createTestingModule({
      imports: [SessionSecondFactorModule],
      controllers: [Probe],
    }).compile();
    const app: INestApplication = built.createNestApplication();
    let proven = false;
    app.use((req: { user?: object }, _res: unknown, next: () => void) => {
      req.user = { sub: PERSON };
      next();
    });
    jest
      .spyOn(snapshots, 'requireRequestSnapshot')
      .mockImplementation(
        () => ({ subjectId: PERSON, mfa: { sessionProven: proven } }) as never,
      );
    await app.init();
    const server = app.getHttpServer() as Parameters<typeof request>[0];
    await request(server).get('/probe').expect(403);
    proven = true;
    await request(server).get('/probe').expect(200, { held: true });
    await app.close();
  });
});
