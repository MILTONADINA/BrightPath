import { routeResponseMismatches } from '../common/testing/response-shape.spec-helper';
import { ClinicalReferralController } from './clinical-referral.controller';
import { ClinicalReferralService } from './clinical-referral.service';
import {
  IssueClinicalReferralDto,
  UpdateClinicalReferralDto,
} from './dto/clinical-referral.dto';

/** INV-CONTRACT-023: issue and update publish what `toReferralResult` returns. */
const SCHOOL = '11111111-1111-4111-8111-111111111111';
const LEARNER = '22222222-2222-4222-8222-222222222222';
const SCOPE = { tenantWide: false, organizationIds: [SCHOOL] };

function world(configured: boolean) {
  let row: Record<string, unknown> | null = null;
  const prisma = {
    students: {
      findFirst: jest
        .fn()
        .mockResolvedValue({ id: LEARNER, organization_id: SCHOOL }),
    },
    clinical_referrals: {
      findFirst: jest.fn(
        async ({ where }: { where: Record<string, unknown> }) =>
          row &&
          Object.entries(where).every(([key, value]) => row?.[key] === value)
            ? row
            : null,
      ),
      create: jest.fn(async ({ data }: { data: Record<string, unknown> }) => {
        row = {
          id: '33333333-3333-4333-8333-333333333333',
          version_no: 1,
          dispatch_state: 'pending',
          follow_up_state: 'open',
          created_at: new Date('2026-06-01T09:00:00Z'),
          updated_at: new Date('2026-06-01T09:00:00Z'),
          ...data,
        };
        return row;
      }),
      updateMany: jest.fn(
        async ({ data }: { data: Record<string, unknown> }) => {
          row = { ...row, ...data };
          return { count: 1 };
        },
      ),
    },
  };
  return new ClinicalReferralService(
    prisma as never,
    {
      hasIssuingAuthority: jest.fn().mockResolvedValue(true),
      recipientHasAuthority: jest.fn().mockResolvedValue(true),
    },
    {
      isConfigured: () => configured,
      send: jest.fn().mockResolvedValue('sent'),
    },
  );
}

const content = {
  recipient_ref: 'district-clinic-4',
  purpose_code: 'follow_up',
  minimum_summary: 'Please review recurring headaches',
};

describe('INV-CONTRACT-023 clinical referral responses match their published DTOs', () => {
  it('issue and update: first write and replay, with and without a dispatch adapter', async () => {
    const issued: unknown[] = [];
    const updated: unknown[] = [];
    for (const configured of [false, true]) {
      const service = world(configured);
      const issue = Object.assign(new IssueClinicalReferralDto(), {
        learner_id: LEARNER,
        intent_id: '44444444-4444-4444-8444-444444444444',
        ...content,
      });
      const first = await service.issue('t-1', 'a-1', SCOPE, issue);
      issued.push(first, await service.issue('t-1', 'a-1', SCOPE, issue));
      const update = Object.assign(new UpdateClinicalReferralDto(), {
        intent_id: '55555555-5555-4555-8555-555555555555',
        base_version_no: 1,
        ...content,
        minimum_summary: 'Headaches continue after rest',
      });
      updated.push(
        await service.update('t-1', 'a-1', SCOPE, first.id, update),
        await service.update('t-1', 'a-1', SCOPE, first.id, update),
      );
    }
    expect(issued).toMatchObject([
      { replayed: false, dispatch_state: 'pending' },
      { replayed: true },
      { replayed: false, dispatch_state: 'sent' },
      { replayed: true },
    ]);
    expect(updated).toMatchObject([
      { replayed: false, version_no: 2 },
      { replayed: true },
      { replayed: false, version_no: 2 },
      { replayed: true },
    ]);
    expect([
      ...issued.flatMap((body) =>
        routeResponseMismatches(ClinicalReferralController, 'issue', body),
      ),
      ...updated.flatMap((body) =>
        routeResponseMismatches(ClinicalReferralController, 'update', body),
      ),
    ]).toEqual([]);
  });
});
