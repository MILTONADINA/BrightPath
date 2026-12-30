/**
 * FR-007 (BP-BLUEPRINT-0729-001): mobile readiness is never claimed because
 * the portal is responsive; native, PWA, M-Pesa, SMS and WhatsApp claims need
 * the exact admitted journey plus provider, merchant, consent, privacy and
 * recovery evidence.
 */
import {
  ALUMNI_RELEASE_CLAIMS,
  evaluateReleaseClaim,
  JourneyEvidence,
} from './alumni-journey-claims.helper';
import { AlumniJourneysService } from './alumni-journeys.service';
import { CTX } from './alumni-outcomes.spec-helper';
import { prismaClientDouble } from '../common/testing/prisma-double.spec-helper';
import {
  unboundEvidence,
  versionInForce,
} from './governed-evidence/evidence-double.spec-helper';

const FULL: JourneyEvidence = {
  journey: 'DIRECTORY',
  surface: 'NATIVE',
  mode: 'CONNECTED_ONLY',
  admitted_in_profile: 'ALUMNI_PROFILE_X',
  provider_evidence_refs: ['PROV-1'],
  merchant_evidence_ref: 'MER-1',
  consent_evidence_ref: 'C-1',
  privacy_evidence_ref: 'P-1',
  recovery_evidence_ref: 'R-1',
  cache_max_age_seconds: null,
  cache_signature_ref: null,
};

describe('FR-007 release claims need exact journey and provider evidence', () => {
  it('a responsive portal alone supports no claim', () => {
    expect(Array.from(ALUMNI_RELEASE_CLAIMS).length).toBeGreaterThan(0);
    for (const claim of ALUMNI_RELEASE_CLAIMS) {
      const d = evaluateReleaseClaim(claim, [], ['RESPONSIVE_PORTAL']);
      expect(d.supported).toBe(false);
      expect(d.reasons).toEqual(
        expect.arrayContaining([
          'APPEARANCE_IS_NOT_EVIDENCE',
          'NO_ADMITTED_JOURNEY',
        ]),
      );
    }
  });

  it('mobile-ready, native and PWA stay refused (O-49-3) even with full evidence', () => {
    expect(evaluateReleaseClaim('MOBILE_READY', [FULL]).reasons).toEqual([
      'O_49_3_NO_NATIVE_OR_PWA_JOURNEY',
    ]);
    expect(evaluateReleaseClaim('NATIVE', [FULL]).reasons).toContain(
      'O_49_3_NO_NATIVE_OR_PWA_JOURNEY',
    );
    expect(
      evaluateReleaseClaim('PWA', [{ ...FULL, surface: 'PWA' }]).supported,
    ).toBe(false);
  });

  it('provider claims stay refused while no provider exists (OWNER-PROVIDER-001)', () => {
    for (const claim of [
      'MPESA_DONATION',
      'SMS_REMINDER',
      'WHATSAPP_LINK',
    ] as const) {
      expect(evaluateReleaseClaim(claim, [FULL]).reasons).toContain(
        'OWNER_PROVIDER_001_NO_PROVIDER',
      );
    }
  });

  it('missing merchant or provider evidence is named per journey', () => {
    const d = evaluateReleaseClaim('MPESA_DONATION', [
      { ...FULL, provider_evidence_refs: [], merchant_evidence_ref: null },
    ]);
    expect(d.reasons).toEqual(
      expect.arrayContaining([
        'PROVIDER_EVIDENCE_MISSING:DIRECTORY',
        'MERCHANT_EVIDENCE_MISSING:DIRECTORY',
      ]),
    );
  });

  it('an unadmitted journey record supports nothing', () => {
    const d = evaluateReleaseClaim('MOBILE_READY', [
      { ...FULL, admitted_in_profile: null },
    ]);
    expect(d).toMatchObject({ supported: false });
    expect(d.reasons).toContain('NO_ADMITTED_JOURNEY');
  });

  it('the reviewer list is leaf-scoped, bounded and evaluates claims', async () => {
    const prisma = {
      alumni_journey_evidence: {
        findMany: jest.fn().mockResolvedValue([{ id: 'j-1', ...FULL }]),
      },
    };
    const evidence = unboundEvidence();
    jest
      .spyOn(evidence, 'listInForce')
      .mockResolvedValue([versionInForce({ submission_id: 'j-1' })]);
    const service = new AlumniJourneysService(
      prismaClientDouble(prisma),
      evidence,
    );
    const res = await service.list(CTX, { organization_id: 'o-1' });
    expect(evidence.listInForce).toHaveBeenCalledWith(CTX, 'JOURNEY');
    expect(
      prisma.alumni_journey_evidence.findMany.mock.calls[0][0],
    ).toMatchObject({
      where: {
        tenant_id: 't-1',
        organization_id: 'o-1',
        id: { in: ['j-1'] },
      },
      take: 26,
    });
    expect(res.claims_on_page.every((c) => c.supported === false)).toBe(true);
  });
});
