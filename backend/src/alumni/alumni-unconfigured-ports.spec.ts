import { DomainException } from '../common/errors/domain.exception';
import { UNCONFIGURED_EVENT_OPS_PORTS } from './alumni-event-ops.ports';
import { UNCONFIGURED_ALUMNI_JOBS_COMMUNITY_PORTS } from './alumni-jobs-community.ports';
import { UNCONFIGURED_PROFILE_CONSENT_PORTS } from './alumni-onboarding-binding.helper';
import { UNCONFIGURED_CONTRIBUTION_PORTS } from './alumni-contribution-model.helper';
import { UNCONFIGURED_ONBOARDING_PORTS } from './alumni-onboarding-invitation.helper';
import { UNCONFIGURED_ALUMNI_EVENT_PORTS } from './alumni-event-model.helper';
import { UNCONFIGURED_ACCEPTANCE_PORTS } from './alumni-contribution-acceptance.helper';
import { UNCONFIGURED_FINANCE_LINK_PORTS } from './alumni-finance-link.helper';
import { UNCONFIGURED_ALUMNI_CONSENT_PORTS } from './alumni-consent-context.helper';
import { UNCONFIGURED_ENGAGEMENT_PORTS } from './alumni-contribution-engagement.helper';
import { UNCONFIGURED_THANKS_CONTENT_PORTS } from './alumni-event-thanks.helper';
import { UnboundAlumniMentorshipIdentity } from './alumni-mentorship-identity.port';
import { NoGrantsAlumniFieldGrantReader } from './alumni-field-grants.port';
import { DenyAllAlumniDmCapabilityGrants } from './alumni-dm-capability-grants.port';

type Ports = Record<string, (...a: never[]) => unknown>;
async function outcomes(ports: Ports): Promise<Record<string, unknown>> {
  const out: Record<string, unknown> = {};
  for (const [k, fn] of Object.entries(ports)) {
    try {
      out[k] = await fn();
    } catch (e) {
      out[k] = e instanceof DomainException ? 'REFUSED' : e;
    }
  }
  return out;
}

describe('unconfigured alumni ports fail closed', () => {
  it('event ops ports grant nothing and refuse delivery', async () => {
    expect(await outcomes(UNCONFIGURED_EVENT_OPS_PORTS as never)).toEqual({
      eventVersion: null,
      deriveAudience: null,
      providerAdmitted: false,
      communicationConsent: null,
      mediaConsentCurrent: false,
      thanksPurposeApproval: null,
      deliver: 'REFUSED',
    });
  });

  it('jobs/community ports deny every fact and never report delivery', async () => {
    const o = await outcomes(UNCONFIGURED_ALUMNI_JOBS_COMMUNITY_PORTS as never);
    expect(o.deliver).toBe('INDETERMINATE');
    for (const [k, v] of Object.entries(o))
      if (k !== 'deliver') expect([null, false]).toContain(v);
  });

  it('onboarding and profile-consent ports refuse identity, sending and field choices', async () => {
    expect(await outcomes(UNCONFIGURED_ONBOARDING_PORTS as never)).toEqual({
      awardFacts: null,
      purposeBasis: null,
      destination: { verified: false, channelConsented: false },
      senderAdmitted: false,
      send: 'REFUSED',
      ceremonySubject: null,
    });
    expect(await outcomes(UNCONFIGURED_PROFILE_CONSENT_PORTS as never)).toEqual(
      {
        catalogue: { fields: [], audiences: [] },
        recordFieldChoice: 'REFUSED',
      },
    );
  });

  it.each([
    ['contribution', UNCONFIGURED_CONTRIBUTION_PORTS],
    ['event', UNCONFIGURED_ALUMNI_EVENT_PORTS],
    ['acceptance', UNCONFIGURED_ACCEPTANCE_PORTS],
    ['finance link', UNCONFIGURED_FINANCE_LINK_PORTS],
    ['consent', UNCONFIGURED_ALUMNI_CONSENT_PORTS],
    ['engagement', UNCONFIGURED_ENGAGEMENT_PORTS],
  ])('%s ports resolve every fact to null', async (_n, ports) => {
    const o = await outcomes(ports as never);
    expect(Object.keys(o).length).toBeGreaterThan(0);
    for (const v of Object.values(o)) expect(v).toBeNull();
  });

  it('thanks content is never approved by default', async () => {
    await expect(
      UNCONFIGURED_THANKS_CONTENT_PORTS.approvedThanksContent({} as never),
    ).resolves.toBe(false);
  });

  it('default injectable adapters bind no identity and grant nothing', async () => {
    const id = new UnboundAlumniMentorshipIdentity();
    await expect(id.boundAlumniId()).resolves.toBeNull();
    await expect(id.learnerEligibility()).resolves.toBeNull();
    const fields = new NoGrantsAlumniFieldGrantReader();
    await expect(fields.discoveryRecords()).resolves.toEqual(new Map());
    await expect(fields.currentPurposeGrant()).resolves.toBeNull();
    await expect(
      new DenyAllAlumniDmCapabilityGrants().grantedOrganizationId(),
    ).resolves.toBeNull();
  });
});
