import type {
  research_reminder_consents,
  research_reminder_rules,
  research_reminders,
} from '@prisma/client';
import { routeResponseMismatches } from '../common/testing/response-shape.spec-helper';
import { UniversityResearchReminderController } from './university-research-reminders.controller';
import { UniversityResearchReminderService } from './university-research-reminders.service';
import { UniversityResearchReminderRuleService } from './university-research-reminder-rule.service';
import {
  AT,
  INTENT,
  ORG,
  OTHER_ID,
  PROGRAMME,
  PROJECT,
  ROW_ID,
  TENANT,
  USER,
  asPrisma,
  createReturns,
  createdData,
  fakePrisma,
  researchContext,
  seedCallerStaff,
  seedProject,
} from './university-research-shape.spec-helper';

/** INV-CONTRACT-023: reminder rules, consents and reminders return their stored rows. */
describe('INV-CONTRACT-023 university research reminder responses match their published DTOs', () => {
  const rule: research_reminder_rules = {
    id: OTHER_ID,
    tenant_id: TENANT,
    organization_id: ORG,
    programme_id: PROGRAMME,
    due_work: 'progress_report',
    version: 1,
    lead_days: 7,
    intent_id: INTENT,
    intent_digest: 'digest',
    created_by: USER,
    created_at: AT,
  };
  const consent: research_reminder_consents = {
    id: ROW_ID,
    tenant_id: TENANT,
    organization_id: ORG,
    recipient_user_id: OTHER_ID,
    purpose: 'reminder',
    active: true,
    recorded_by: USER,
    intent_id: INTENT,
    intent_digest: 'digest',
    recorded_at: AT,
  };
  const reminder: research_reminders = {
    id: ROW_ID,
    tenant_id: TENANT,
    organization_id: ORG,
    project_id: PROJECT,
    due_work: 'progress_report',
    rule_id: OTHER_ID,
    rule_version: 1,
    recipient_user_id: OTHER_ID,
    delivery_state: 'queued',
    intent_id: INTENT,
    intent_digest: 'digest',
    created_by: USER,
    created_at: AT,
  };

  function world(outcome: 'delivered' | 'failed' = 'delivered') {
    const fake = fakePrisma();
    seedProject(fake);
    seedCallerStaff(fake);
    fake.programs.findFirst.mockResolvedValue({
      id: PROGRAMME,
      organization_id: ORG,
    });
    const prisma = asPrisma(fake);
    const provider = { send: jest.fn().mockResolvedValue(outcome) };
    return {
      fake,
      reminders: new UniversityResearchReminderService(prisma, provider),
      rules: new UniversityResearchReminderRuleService(prisma),
    };
  }

  it('createRule: first write and replay', async () => {
    const { fake, rules } = world();
    createReturns(fake.research_reminder_rules, rule);
    const dto = {
      intent_id: INTENT,
      programme_id: PROGRAMME,
      due_work: 'progress_report' as const,
      lead_days: 7,
    };
    const first = await rules.createRule(researchContext(), dto);
    fake.research_reminder_rules.findFirst.mockResolvedValueOnce(rule);
    const replay = await rules.createRule(researchContext(), dto);
    for (const body of [first, replay]) {
      expect(
        routeResponseMismatches(
          UniversityResearchReminderController,
          'createRule',
          body,
        ),
      ).toEqual([]);
    }
  });

  it('recordConsent: first write and replay', async () => {
    const { fake, rules } = world();
    createReturns(fake.research_reminder_consents, consent);
    const dto = {
      intent_id: INTENT,
      organization_id: ORG,
      recipient_user_id: OTHER_ID,
      purpose: 'reminder' as const,
      active: true,
    };
    const first = await rules.recordConsent(researchContext(), dto);
    fake.research_reminder_consents.findFirst.mockResolvedValueOnce({
      ...consent,
      intent_digest: createdData(fake.research_reminder_consents).intent_digest,
    });
    const replay = await rules.recordConsent(researchContext(), dto);
    expect(fake.research_reminder_consents.create).toHaveBeenCalledTimes(1);
    for (const body of [first, replay]) {
      expect(
        routeResponseMismatches(
          UniversityResearchReminderController,
          'recordConsent',
          body,
        ),
      ).toEqual([]);
    }
  });

  it.each(['delivered', 'failed'] as const)(
    'dispatch: a %s delivery and its replay',
    async (outcome) => {
      const { fake, reminders } = world(outcome);
      fake.research_reminder_rules.findFirst.mockResolvedValue(rule);
      fake.research_reminder_consents.findFirst.mockResolvedValue(consent);
      createReturns(fake.research_reminders, reminder);
      fake.research_reminders.update.mockImplementation(
        ({ data }: { data: Partial<research_reminders> }) =>
          Promise.resolve({ ...reminder, ...data }),
      );
      const dto = {
        intent_id: INTENT,
        due_work: 'progress_report' as const,
        recipient_user_id: OTHER_ID,
      };
      const first = await reminders.dispatch(researchContext(), PROJECT, dto);
      fake.research_reminders.findFirst.mockResolvedValueOnce({
        ...reminder,
        intent_digest: createdData(fake.research_reminders).intent_digest,
      });
      const replay = await reminders.dispatch(researchContext(), PROJECT, dto);
      for (const body of [first, replay]) {
        expect(
          routeResponseMismatches(
            UniversityResearchReminderController,
            'dispatch',
            body,
          ),
        ).toEqual([]);
      }
    },
  );
});
