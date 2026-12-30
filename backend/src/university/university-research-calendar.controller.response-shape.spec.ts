import type {
  research_calendar_intervals,
  research_school_time_policies,
} from '@prisma/client';
import { routeResponseMismatches } from '../common/testing/response-shape.spec-helper';
import { UniversityResearchCalendarController } from './university-research-calendar.controller';
import { UniversityResearchCalendarService } from './university-research-calendar.service';
import { UniversityResearchTimePolicyService } from './university-research-time-policy.service';
import {
  AT,
  INTENT,
  LATER,
  ORG,
  PROJECT,
  ROW_ID,
  TENANT,
  USER,
  asPrisma,
  createReturns,
  createdData,
  fakePrisma,
  researchContext,
  seedProject,
} from './university-research-shape.spec-helper';

/** INV-CONTRACT-023: the calendar routes publish what their services return. */
describe('INV-CONTRACT-023 university research calendar responses match their published DTOs', () => {
  const policy: research_school_time_policies = {
    id: ROW_ID,
    tenant_id: TENANT,
    organization_id: ORG,
    timezone: 'Africa/Nairobi',
    timezone_rule_version: 'tz-2026a',
    intent_id: INTENT,
    intent_digest: 'digest',
    recorded_by: USER,
    recorded_at: AT,
  };
  const interval: research_calendar_intervals = {
    id: ROW_ID,
    tenant_id: TENANT,
    organization_id: ORG,
    project_id: PROJECT,
    kind: 'defence',
    starts_at: new Date('2026-04-01T07:00:00.000Z'),
    ends_at: new Date('2026-04-01T09:00:00.000Z'),
    timezone: 'Africa/Nairobi',
    timezone_rule_version: 'tz-2026a',
    start_day: new Date('2026-04-01T00:00:00.000Z'),
    end_day: new Date('2026-04-01T00:00:00.000Z'),
    intent_id: INTENT,
    intent_digest: 'digest',
    recorded_by: USER,
    recorded_at: AT,
  };

  function world() {
    const fake = fakePrisma();
    seedProject(fake);
    fake.organizations.findFirst.mockResolvedValue({ id: ORG });
    const prisma = asPrisma(fake);
    return {
      fake,
      calendar: new UniversityResearchCalendarService(prisma),
      policies: new UniversityResearchTimePolicyService(prisma),
    };
  }

  it('recordPolicy: first write and replay return the stored row', async () => {
    const { fake, policies } = world();
    createReturns(fake.research_school_time_policies, policy);
    const dto = {
      organization_id: ORG,
      timezone: 'Africa/Nairobi',
      timezone_rule_version: 'tz-2026a',
      intent_id: INTENT,
    };
    const first = await policies.recordPolicy(researchContext(), dto);
    fake.research_school_time_policies.findFirst.mockResolvedValue({
      ...policy,
      intent_digest: createdData(fake.research_school_time_policies)
        .intent_digest,
    });
    const replay = await policies.recordPolicy(researchContext(), dto);
    for (const body of [first, replay]) {
      expect(
        routeResponseMismatches(
          UniversityResearchCalendarController,
          'recordPolicy',
          body,
        ),
      ).toEqual([]);
    }
  });

  it('recordInterval: first write and replay return the stored row', async () => {
    const { fake, calendar } = world();
    fake.research_school_time_policies.findFirst.mockResolvedValue(policy);
    createReturns(fake.research_calendar_intervals, interval);
    const dto = {
      kind: 'defence' as const,
      starts_at: '2026-04-01T07:00:00.000Z',
      ends_at: '2026-04-01T09:00:00.000Z',
      intent_id: INTENT,
    };
    const first = await calendar.recordInterval(
      researchContext(),
      PROJECT,
      dto,
    );
    fake.research_calendar_intervals.findFirst.mockResolvedValue({
      ...interval,
      intent_digest: createdData(fake.research_calendar_intervals)
        .intent_digest,
    });
    const replay = await calendar.recordInterval(
      researchContext(),
      PROJECT,
      dto,
    );
    for (const body of [first, replay]) {
      expect(
        routeResponseMismatches(
          UniversityResearchCalendarController,
          'recordInterval',
          body,
        ),
      ).toEqual([]);
    }
  });

  it('deadlineState: a resolved state and an unresolvable timezone (null)', async () => {
    const { fake, calendar } = world();
    fake.research_calendar_intervals.findFirst.mockResolvedValue({
      ...interval,
      kind: 'deadline',
      end_day: LATER,
    });
    fake.research_school_time_policies.findFirst.mockResolvedValueOnce(policy);
    const resolved = await calendar.deadlineState(researchContext(), PROJECT);
    expect(resolved.state).not.toBeNull();
    fake.research_school_time_policies.findFirst.mockResolvedValueOnce({
      ...policy,
      timezone: 'Not/A_Zone',
    });
    const unresolved = await calendar.deadlineState(researchContext(), PROJECT);
    expect(unresolved.state).toBeNull();
    for (const body of [resolved, unresolved]) {
      expect(
        routeResponseMismatches(
          UniversityResearchCalendarController,
          'deadlineState',
          body,
        ),
      ).toEqual([]);
    }
  });
});
