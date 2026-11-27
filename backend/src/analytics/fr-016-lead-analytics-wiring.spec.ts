import { Test } from '@nestjs/testing';
import { AdmissionsLeadIntakeService } from '../admissions/admissions-lead-intake.service';
import { ADMISSIONS_LEAD_INTAKE_TARGET } from '../admissions/admissions-lead-intake-target';
import { AdmissionsLeadSubmitDto } from '../admissions/dto/admissions-lead-submit.dto';
import { AuditService } from '../audit/audit.service';
import { RateLimitService } from '../cache/rate-limit.service';
import { PrismaService } from '../prisma/prisma.service';
import {
  PRODUCT_ANALYTICS_APPROVAL,
  PRODUCT_ANALYTICS_SINK,
  ProductAnalyticsApproval,
  ProductAnalyticsGate,
} from './product-analytics-gate';

// BP-PRODUCT-ANALYTICS-001 (FR-016) wired into public lead intake (FR-013): lead
// creation emits no optional analytics event unless the approved inventory admits it,
// and a provider outage never changes the lead outcome.

const EVENT = 'admissions.lead_received';

function approval(): ProductAnalyticsApproval {
  const ref = 'ref-1';
  return {
    version: 'inventory-v1',
    killSwitchEngaged: false,
    events: [
      {
        id: EVENT,
        purpose: 'Count accepted leads',
        lawfulBasisRef: ref,
        withdrawalRef: ref,
        minorSensitiveAssessmentRef: ref,
        pseudonymizationRef: ref,
        providerTransferRef: ref,
        samplingRef: ref,
        retentionRef: ref,
      },
    ],
  };
}

describe('BP-PRODUCT-ANALYTICS-001 (FR-016) wired into lead intake', () => {
  describe('wired into lead intake', () => {
    async function intakeWith(
      current: ProductAnalyticsApproval | null,
      sink: { record: jest.Mock },
    ) {
      const stored: unknown[] = [];
      const prisma = {
        admission_lead_policies: {
          findFirst: async () => ({
            id: 'policy-1',
            version: 1,
            allowed_channels: ['EMAIL'],
            notice_version: 'notice-1',
            retention_days: 30,
            max_pending_leads: 5,
          }),
        },
        admission_leads: {
          findFirst: async () => null,
          count: async () => 0,
          create: async (args: { data: unknown }) => {
            stored.push(args.data);
            return { id: 'lead-1' };
          },
        },
        admission_outbox: { create: async () => ({}) },
        $transaction: async <T>(fn: (tx: unknown) => Promise<T>) => fn(prisma),
      };
      const moduleRef = await Test.createTestingModule({
        providers: [
          AdmissionsLeadIntakeService,
          ProductAnalyticsGate,
          { provide: PrismaService, useValue: prisma },
          { provide: AuditService, useValue: { logAwait: jest.fn() } },
          {
            provide: RateLimitService,
            useValue: {
              check: async () => ({ allowed: true, current: 1, remaining: 4 }),
            },
          },
          {
            provide: ADMISSIONS_LEAD_INTAKE_TARGET,
            useValue: {
              resolve: async () => ({ tenantId: 't-1', organizationId: 's-1' }),
            },
          },
          {
            provide: PRODUCT_ANALYTICS_APPROVAL,
            useValue: { current: async () => current },
          },
          { provide: PRODUCT_ANALYTICS_SINK, useValue: sink },
        ],
      }).compile();
      return { service: moduleRef.get(AdmissionsLeadIntakeService), stored };
    }

    const body = Object.assign(new AdmissionsLeadSubmitDto(), {
      purpose: 'ADMISSIONS_ENQUIRY',
      channel: 'EMAIL',
      contact_name: 'Amina Visitor',
      contact_value: 'amina@example.test',
      notice_version: 'notice-1',
      declares_adult_submitter: true,
    });

    it('creates the lead and emits no analytics event when none is approved', async () => {
      const sink = { record: jest.fn() };
      const { service, stored } = await intakeWith(null, sink);

      await expect(service.submit(body)).resolves.toEqual({ accepted: true });
      expect(stored).toHaveLength(1);
      expect(sink.record).not.toHaveBeenCalled();
    });

    it('emits only the inventoried id when separately admitted, and a provider outage still accepts the lead', async () => {
      const sink = { record: jest.fn().mockResolvedValue(undefined) };
      const admitted = await intakeWith(approval(), sink);
      await admitted.service.submit(body);
      expect(sink.record).toHaveBeenCalledWith({
        eventId: EVENT,
        approvalVersion: 'inventory-v1',
      });

      const down = { record: jest.fn().mockRejectedValue(new Error('down')) };
      const outage = await intakeWith(approval(), down);
      await expect(outage.service.submit(body)).resolves.toEqual({
        accepted: true,
      });
      expect(outage.stored).toHaveLength(1);
    });
  });
});
