import { routeResponseMismatches } from '../common/testing/response-shape.spec-helper';
import { ClinicalConsentPolicyController } from './clinical-consent-policy.controller';
import { ClinicalConsentPolicyService } from './clinical-consent-policy.service';
import { PublishConsentPolicyDto } from './dto/publish-consent-policy.dto';

/** INV-CONTRACT-023: the consent-policy route publishes what `policyResponse` returns. */
const SCHOOL = '11111111-1111-4111-8111-111111111111';

describe('INV-CONTRACT-023 consent policy response matches its published DTO', () => {
  it('publish: first version and the replay', async () => {
    let stored: Record<string, unknown> | null = null;
    const delegate = {
      findFirst: jest.fn(async ({ select }: { select?: object }) =>
        select ? null : stored,
      ),
      create: jest.fn(async ({ data }: { data: Record<string, unknown> }) => {
        stored = {
          id: '22222222-2222-4222-8222-222222222222',
          published_at: new Date('2026-06-01T09:00:00Z'),
          ...data,
        };
        return stored;
      }),
    };
    const prisma = {
      clinical_consent_policy_versions: delegate,
      $transaction: jest.fn((cb: (tx: unknown) => unknown) =>
        cb({ clinical_consent_policy_versions: delegate }),
      ),
    };
    const service = new ClinicalConsentPolicyService(prisma as never);
    const dto = Object.assign(new PublishConsentPolicyDto(), {
      organization_id: SCHOOL,
      policy_ref: 'consent-policy-v1',
      intent_id: '33333333-3333-4333-8333-333333333333',
    });
    const scope = { tenantWide: false, organizationIds: [SCHOOL] };
    const first = await service.publish('t-1', 'a-1', scope, dto);
    const replay = await service.publish('t-1', 'a-1', scope, dto);
    expect([first.version_no, first.replayed, replay.replayed]).toEqual([
      1,
      false,
      true,
    ]);
    expect(
      [first, replay].flatMap((body) =>
        routeResponseMismatches(
          ClinicalConsentPolicyController,
          'publish',
          body,
        ),
      ),
    ).toEqual([]);
  });
});
