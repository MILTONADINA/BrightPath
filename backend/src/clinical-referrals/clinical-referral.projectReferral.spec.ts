import { ClinicalReferralService } from './clinical-referral.service';
import {
  UnconfiguredReferralDispatch,
  type ReferralAuthorityPort,
  type ReferralDispatchPort,
} from './clinical-referral.ports';
import { IssueClinicalReferralDto } from './dto/clinical-referral.dto';
import type { PrismaService } from '../prisma/prisma.service';

/**
 * Row `clinical-referral.helper:projectReferral` (FR-007, FR-011). The projection
 * is the only data that leaves the platform, and it is built in the real dispatch
 * step of ClinicalReferralService.issue: the recipient receives the minimum fields
 * for the stored referral, never the learner's health record.
 */

const asPrisma = (value: object) => value as PrismaService;

const TENANT = 'tenant-1';
const SCHOOL = 'school-a';
const ACTOR = 'user-clinician-1';
const LEARNER = 'stu-a';
const RECIPIENT = 'clinic-district-2';
const INTENT = '21212121-2121-4212-8212-212121212121';
const SCOPE = { tenantWide: false, organizationIds: [SCHOOL] };

const issueDto = () =>
  Object.assign(new IssueClinicalReferralDto(), {
    learner_id: LEARNER,
    intent_id: INTENT,
    recipient_ref: RECIPIENT,
    purpose_code: 'specialist-review',
    minimum_summary: 'Requests a specialist vision review.',
  });

describe('clinical-referral.helper:projectReferral', () => {
  let prisma: {
    students: { findFirst: jest.Mock };
    clinical_referrals: {
      findFirst: jest.Mock;
      create: jest.Mock;
      updateMany: jest.Mock;
    };
  };
  let authority: ReferralAuthorityPort;
  let dispatch: { isConfigured: jest.Mock; send: jest.Mock };

  beforeEach(() => {
    prisma = {
      students: {
        findFirst: jest
          .fn()
          .mockResolvedValue({ id: LEARNER, organization_id: SCHOOL }),
      },
      clinical_referrals: {
        findFirst: jest.fn().mockResolvedValue(null),
        create: jest.fn(async ({ data }) => ({
          id: 'ref-1',
          version_no: 1,
          dispatch_state: 'pending',
          follow_up_state: 'open',
          ...data,
        })),
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
    };
    authority = {
      hasIssuingAuthority: jest.fn().mockResolvedValue(true),
      recipientHasAuthority: jest.fn().mockResolvedValue(true),
    } as ReferralAuthorityPort;
    dispatch = {
      isConfigured: jest.fn().mockReturnValue(true),
      send: jest.fn().mockResolvedValue('sent'),
    };
  });

  const service = () =>
    new ClinicalReferralService(
      asPrisma(prisma),
      authority,
      dispatch as ReferralDispatchPort,
    );

  it('the dispatched projection carries exactly the stored minimum fields', async () => {
    await service().issue(TENANT, ACTOR, SCOPE, issueDto());
    expect(dispatch.send).toHaveBeenCalledTimes(1);
    expect(dispatch.send).toHaveBeenCalledWith({
      referral_id: 'ref-1',
      learner_ref: LEARNER,
      recipient_ref: RECIPIENT,
      purpose_code: 'specialist-review',
      minimum_summary: 'Requests a specialist vision review.',
      version_no: 1,
    });
  });

  it('the projection never includes the health record, diagnosis or treatment', async () => {
    await service().issue(TENANT, ACTOR, SCOPE, issueDto());
    const sent = JSON.stringify(dispatch.send.mock.calls[0][0]);
    expect(sent).not.toMatch(/diagnosis|treatment|prescription|complaint/i);
  });

  it('with no dispatch adapter configured nothing is projected or sent', async () => {
    const unsent = new ClinicalReferralService(
      asPrisma(prisma),
      authority,
      new UnconfiguredReferralDispatch(),
    );
    const result = await unsent.issue(TENANT, ACTOR, SCOPE, issueDto());
    expect(dispatch.send).not.toHaveBeenCalled();
    expect(result).toMatchObject({ dispatch_state: 'pending' });
  });
});
