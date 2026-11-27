import { AssetJourneyCustodyReportService } from './asj-reports-custody.service';
import { AssetJourneyAdvisoriesCronController } from './asj-advisories.job';
import {
  ASSET,
  SCHOOL,
  SCOPE,
  TENANT,
  makeFakePrisma,
} from './asj-test-fixtures.spec-helper';
import type { PrismaService } from '../../prisma/prisma.service';

jest.mock('./asj-context.helper', () => ({
  ...jest.requireActual('./asj-context.helper'),
  resolveJourneyScope: jest.fn(),
}));
import { resolveJourneyScope } from './asj-context.helper';

const scoped = { tenant_id: TENANT, organization_id: SCHOOL };
const ASSET_2 = '99999999-9999-4999-8999-999999999999';

describe('custody report holder at as-of from journey events', () => {
  beforeEach(() =>
    (resolveJourneyScope as jest.Mock).mockReset().mockResolvedValue(SCOPE),
  );

  it('derives the holder from acknowledged handovers and applied transitions, in scope', async () => {
    const prisma = makeFakePrisma();
    prisma.assets.findMany.mockResolvedValue([
      {
        id: ASSET,
        status: 'in_use',
        location: 'Lab',
        assigned_to: 'staff-1',
        custody_version: 2,
      },
      {
        id: ASSET_2,
        status: 'in_use',
        location: null,
        assigned_to: null,
        custody_version: 1,
      },
    ]);
    prisma.asset_assignment_transitions.findMany.mockResolvedValue([
      { asset_id: ASSET_2, created_at: new Date('2026-01-01T00:00:00Z') },
    ]);
    prisma.asset_handovers.findMany.mockResolvedValue([
      { handover_id: 'h1', asset_id: ASSET, recipient_id: 'user-9' },
      { handover_id: 'h2', asset_id: ASSET, recipient_id: 'user-x' },
    ]);
    prisma.asset_handover_acks.findMany.mockResolvedValue([
      { handover_id: 'h1', acknowledged_at: new Date('2026-02-01T00:00:00Z') },
    ]);
    const out = await new AssetJourneyCustodyReportService(
      prisma as unknown as PrismaService,
    ).custody('actor', {
      organizationId: SCHOOL,
      asOf: '2026-03-01',
    } as never);
    expect(prisma.asset_handover_acks.findMany).toHaveBeenCalledWith({
      where: { ...scoped, handover_id: { in: ['h1', 'h2'] } },
      select: { handover_id: true, acknowledged_at: true },
      take: 2,
    });
    expect(prisma.asset_handovers.findMany.mock.calls[0][0].where).toEqual({
      ...scoped,
      asset_id: { in: [ASSET, ASSET_2] },
      state: 'ACKNOWLEDGED',
    });
    const [a, b] = out.data;
    expect(a).toMatchObject({
      holderRef: { type: 'user', id: 'user-9' },
      holderSource: 'JOURNEY',
      missing: [],
    });
    expect(b).toMatchObject({
      holderRef: null,
      holderSource: 'JOURNEY',
      missing: ['location'],
    });
  });

  it('skips the acknowledgement read when no handover was acknowledged', async () => {
    const prisma = makeFakePrisma();
    prisma.assets.findMany.mockResolvedValue([
      {
        id: ASSET,
        status: 'in_use',
        location: 'Lab',
        assigned_to: 'staff-1',
        custody_version: 2,
      },
    ]);
    const out = await new AssetJourneyCustodyReportService(
      prisma as unknown as PrismaService,
    ).custody('actor', {
      organizationId: SCHOOL,
    } as never);
    expect(prisma.asset_handover_acks.findMany).not.toHaveBeenCalled();
    expect(out.data[0]).toMatchObject({
      holderRef: { type: 'staff', id: 'staff-1' },
      holderSource: 'PROJECTION',
    });
  });
});

describe('advisory cron controller', () => {
  it('returns ok with the job result', async () => {
    const job = {
      run: jest
        .fn()
        .mockResolvedValue({
          admitted: true,
          scopes: 2,
          created: 1,
          truncated: false,
        }),
    };
    const out = await new AssetJourneyAdvisoriesCronController(
      job as never,
    ).run();
    expect(out).toEqual({
      ok: true,
      admitted: true,
      scopes: 2,
      created: 1,
      truncated: false,
    });
  });
});
