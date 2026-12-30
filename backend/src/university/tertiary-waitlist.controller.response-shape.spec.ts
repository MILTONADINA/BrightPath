import { routeResponseMismatches } from '../common/testing/response-shape.spec-helper';
import { UniversityTertiaryWaitlistController } from './tertiary-waitlist.controller';
import { UniversityWaitlistJoinService } from './university-waitlist-join.service';
import { TertiaryWaitlistNotifier } from './university-waitlist-notifier';
import { UniversityWaitlistOfferService } from './university-waitlist-offer.service';
import { universityTestRequest } from './university-test-context.spec-helper';
import { tertiaryShapeController } from './university-tertiary-shape.spec-helper';
import type { Tables } from './university-tertiary-prisma.spec-helper';

const TENANT = 'tenant-1';
const SCHOOL = '22222222-2222-4222-8222-222222222222';
const OFFERING = '11111111-1111-4111-8111-111111111111';
const RELEASE = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const learner = (n: number) => `0000000${n}-0000-4000-8000-000000000000`;
const leaf = { tenant_id: TENANT, organization_id: SCHOOL };

function fixture(): Tables {
  return {
    tertiary_offering_publications: [
      { ...leaf, offering_id: OFFERING, programme_key: 'BSC-CS' },
    ],
    tertiary_waitlist_policies: [
      {
        ...leaf,
        programme_key: 'BSC-CS',
        version: 1,
        offer_expiry_hours: 48,
        effective_from: new Date('2020-01-01'),
      },
    ],
    tertiary_registration_transitions: [
      { id: RELEASE, ...leaf, offering_id: OFFERING, kind: 'drop' },
    ],
    students: [1, 2].map((n) => ({
      id: learner(n),
      ...leaf,
      current_status: 'active',
      deleted_at: null,
    })),
    programs: [{ id: 'prog-1', ...leaf, program_code: 'BSC-CS' }],
    student_program_enrollments: [1, 2].map((n) => ({
      id: `enr-${n}`,
      tenant_id: TENANT,
      student_id: learner(n),
      program_id: 'prog-1',
      status: 'active',
    })),
    tertiary_waitlist_positions: [],
    tertiary_waitlist_offers: [],
  };
}

/** A stored position, including the columns the database defaults. */
const waiting = (n: number, rank: number) => ({
  id: `pos-${n}`,
  ...leaf,
  offering_id: OFFERING,
  student_id: learner(n),
  rank,
  status: 'waiting',
  intent_id: `intent-waitlist-join-${n}`,
});

const shape = (handler: string, body: unknown) =>
  routeResponseMismatches(UniversityTertiaryWaitlistController, handler, body);

/** INV-CONTRACT-023: join and offer publish `WaitlistJoinResult` and `WaitlistOfferResult`. */
describe('INV-CONTRACT-023 tertiary waitlist responses match their published DTOs', () => {
  it('offer with nobody waiting (none), join (joined, replayed), offer to a waiting position (offered, replayed)', async () => {
    const tables = fixture();
    const controller = await tertiaryShapeController(
      UniversityTertiaryWaitlistController,
      [UniversityWaitlistJoinService, UniversityWaitlistOfferService],
      tables,
      [
        {
          provide: TertiaryWaitlistNotifier,
          useValue: { notify: () => Promise.resolve(true) },
        },
      ],
    );
    const req = universityTestRequest(
      TENANT,
      'registrar-1',
      'registrar',
      SCHOOL,
    );
    const offer = () =>
      controller.offer(
        { organization_id: SCHOOL, offering_id: OFFERING, release_id: RELEASE },
        req,
      );
    const none = await offer();
    const join = () =>
      controller.join(
        {
          intent_id: 'intent-waitlist-join-2',
          organization_id: SCHOOL,
          offering_id: OFFERING,
          student_id: learner(2),
          rank: 1,
        },
        req,
      );
    const joined = await join();
    const joinReplay = await join();
    // The joined row as the database stores it (`status` defaults to waiting).
    tables.tertiary_waitlist_positions.splice(0, 1, waiting(2, 1));
    const offered = await offer();
    const offerReplay = await offer();
    expect(none.status).toBe('none');
    expect([joined.status, joinReplay.status]).toEqual(['joined', 'replayed']);
    expect([offered.status, offerReplay.status]).toEqual([
      'offered',
      'replayed',
    ]);
    for (const body of [joined, joinReplay]) {
      expect(shape('join', body)).toEqual([]);
    }
    for (const body of [none, offered, offerReplay]) {
      expect(shape('offer', body)).toEqual([]);
    }
  });
});
