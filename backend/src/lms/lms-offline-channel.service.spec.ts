import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { smsPayloadLeaks } from '../common/graph-lms-offline-channel-policy-helper';
import {
  FIRST_SCHOOL_PORTAL_V1_LMS_OFFLINE,
  type LmsOfflineProfile,
} from '../common/graph-lms-offline-experience-policy-helper';
import type { PrismaService } from '../prisma/prisma.service';
import { LmsOfflineChannelService } from './lms-offline-channel.service';

const scope = {
  tenantId: '11111111-1111-4111-8111-111111111111',
  organizationId: '22222222-2222-4222-8222-222222222222',
  principalId: '33333333-3333-4333-8333-333333333333',
};

const smsOnly: LmsOfflineProfile = {
  ...FIRST_SCHOOL_PORTAL_V1_LMS_OFFLINE,
  id: 'TEST_PROFILE',
  channelProviders: { sms_assignment_notice: 'sandbox-sms', ussd_grades: null },
};

const smsGrant = {
  channel: 'sms_assignment_notice',
  identity_binding_ref: 'identity/1',
  disclosure_class: null,
  provider_ref: 'sandbox-sms',
  consent_ref: 'consent/1',
  revoked_at: null,
};

function harness(profile: LmsOfflineProfile, rows: Record<string, unknown>) {
  const prisma = {
    lms_channel_authorizations: {
      findFirst: jest.fn(({ where }: { where: { channel: string } }) =>
        Promise.resolve(rows[where.channel] ?? null),
      ),
    },
  };
  return {
    service: new LmsOfflineChannelService(
      prisma as unknown as PrismaService,
      profile,
    ),
    prisma,
  };
}

async function reasonOf(p: Promise<unknown>): Promise<string> {
  try {
    await p;
  } catch (err) {
    if (
      err instanceof DomainException &&
      err.code === ErrorCode.LMS_OFFLINE_CHANNEL_DENIED
    ) {
      return String((err.details as { reason: string }).reason);
    }
    throw err;
  }
  return 'allowed';
}

describe('BPB-LMS-OFFLINE-EXPERIENCE D3 server primitives', () => {
  it('BP-BLUEPRINT-0680-AC-001: Enable SMS assignment notices and request USSD grades', async () => {
    const h = harness(smsOnly, { sms_assignment_notice: smsGrant });
    const payload = await h.service.smsAssignmentNotice(scope);
    // The SMS states only that an assignment exists: no score, answer or free text.
    expect(smsPayloadLeaks(payload)).toBe(false);
    expect(JSON.stringify(payload)).not.toMatch(/score|answer|title/i);
    // The USSD grade request is denied by its own boundary.
    expect(await reasonOf(h.service.admitUssdGradeSession(scope))).toBe(
      'provider_not_in_profile',
    );
    // First-school profile: neither channel has a provider; both deny at the server.
    const release1 = harness(FIRST_SCHOOL_PORTAL_V1_LMS_OFFLINE, {
      sms_assignment_notice: smsGrant,
    });
    expect(await reasonOf(release1.service.smsAssignmentNotice(scope))).toBe(
      'provider_not_in_profile',
    );
    expect(await reasonOf(release1.service.admitUssdGradeSession(scope))).toBe(
      'provider_not_in_profile',
    );
  });
});

describe('BPB-LMS-OFFLINE-EXPERIENCE rows US-69.5 and FR-007 (channel service)', () => {
  it('US-69.5: an SMS grant never answers a USSD grade request even when USSD has a provider', async () => {
    const both: LmsOfflineProfile = {
      ...smsOnly,
      channelProviders: {
        sms_assignment_notice: 'sandbox-sms',
        ussd_grades: 'sandbox-ussd',
      },
    };
    const h = harness(both, { sms_assignment_notice: smsGrant });
    expect(await reasonOf(h.service.admitUssdGradeSession(scope))).toBe(
      'grant_missing',
    );
    expect(h.prisma.lms_channel_authorizations.findFirst).toHaveBeenCalledWith({
      where: {
        tenant_id: scope.tenantId,
        organization_id: scope.organizationId,
        principal_id: scope.principalId,
        channel: 'ussd_grades',
      },
    });
  });

  it('FR-007: USSD needs its separate identity binding and grade disclosure authority', async () => {
    const both: LmsOfflineProfile = {
      ...smsOnly,
      channelProviders: {
        sms_assignment_notice: 'sandbox-sms',
        ussd_grades: 'sandbox-ussd',
      },
    };
    const ussd = {
      channel: 'ussd_grades',
      identity_binding_ref: null,
      disclosure_class: 'grades',
      provider_ref: 'sandbox-ussd',
      consent_ref: null,
      revoked_at: null,
    };
    expect(
      await reasonOf(
        harness(both, { ussd_grades: ussd }).service.admitUssdGradeSession(
          scope,
        ),
      ),
    ).toBe('identity_unbound');
    expect(
      await reasonOf(
        harness(both, {
          ussd_grades: {
            ...ussd,
            identity_binding_ref: 'id/1',
            disclosure_class: 'notice',
          },
        }).service.admitUssdGradeSession(scope),
      ),
    ).toBe('disclosure_not_authorized');
    expect(
      await reasonOf(
        harness(both, {
          ussd_grades: { ...ussd, identity_binding_ref: 'id/1' },
        }).service.admitUssdGradeSession(scope),
      ),
    ).toBe('allowed');
    expect(
      await reasonOf(
        harness(both, {
          sms_assignment_notice: { ...smsGrant, consent_ref: null },
        }).service.smsAssignmentNotice(scope),
      ),
    ).toBe('consent_missing');
    expect(
      await reasonOf(
        harness(both, {
          sms_assignment_notice: { ...smsGrant, revoked_at: new Date() },
        }).service.smsAssignmentNotice(scope),
      ),
    ).toBe('grant_revoked');
  });
});
