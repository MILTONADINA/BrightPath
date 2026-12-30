import { resolvePolicyForSubject } from './organization-institution-policy-resolver.helper';
import {
  ALL_SETUP_OPERATIONS,
  OWNER_TENANT_WIDE,
  activationSource,
  actor,
  buildServices,
  completePolicy,
  createDto,
} from './organization-institutions-spec-fixture';

const AT = new Date('2026-06-01T00:00:00Z');
const enrolled = { kind: 'student', active: true };

/** US-62.3 Gherkin: "Policy follows the subject, not the institution type" (BP-BLUEPRINT-0497-AC-001). */
describe('US-62.3 BP-BLUEPRINT-0497-AC-001: Policy follows the subject, not the institution type', () => {
  it('a minor in a tertiary profile and an adult without a guardian grant in a school profile both follow current policy', async () => {
    const tiers = ['institution_model.tier.university'];
    const s = buildServices(
      OWNER_TENANT_WIDE,
      activationSource([...ALL_SETUP_OPERATIONS, ...tiers]),
    );
    const university = (
      await s.institutions.create(
        actor,
        createDto({ institution_type: 'UNIVERSITY' }),
        'k1',
      )
    ).organization_id;
    const school = (
      await s.institutions.create(
        actor,
        createDto({
          intent_id: '15151515-1515-4515-8515-151515151515',
          name: 'School',
          institution_type: 'SECONDARY',
        }),
        'k2',
      )
    ).organization_id;
    await s.policy.publish(actor, university, completePolicy(), 'p1');
    await s.policy.publish(
      actor,
      school,
      completePolicy({ intent_id: '16161616-1616-4616-8616-161616161616' }),
      'p2',
    );

    const minor = await s.policy.resolveForSubject(
      actor,
      university,
      {
        dateOfBirth: new Date('2009-09-01T00:00:00Z'),
        relationship: enrolled,
        guardianGrant: { active: true },
      },
      AT,
    );
    expect(minor).toMatchObject({
      resolved: true,
      is_minor: true,
      guardian_required: true,
      guardian_access: 'allowed',
    });

    const adult = await s.policy.resolveForSubject(
      actor,
      school,
      {
        dateOfBirth: new Date('2006-01-01T00:00:00Z'),
        relationship: enrolled,
        guardianGrant: null,
      },
      AT,
    );
    expect(adult).toMatchObject({
      resolved: true,
      is_minor: false,
      guardian_required: false,
      guardian_access: 'denied',
      notify_guardian_of_absence: false,
    });
  });

  it('no taxonomy input exists: the resolver signature takes policy, subject and instant only', () => {
    expect(resolvePolicyForSubject.length).toBe(3);
  });

  it('an inactive relationship or unknown age resolves nothing instead of falling back to a type stereotype', () => {
    const version = {
      version_no: 1,
      effective_from: new Date('2026-01-01T00:00:00Z'),
      effective_to: null,
      age_policy: { age_of_majority_years: 18 },
      guardian_policy: {
        minor_requires_guardian: true,
        adult_guardian_access: 'none' as const,
      },
      attendance_policy: {
        attendance_mode: 'daily' as const,
        notify_guardian_of_minor_absence: true,
      },
    };
    expect(
      resolvePolicyForSubject(
        [version],
        { dateOfBirth: null, relationship: enrolled, guardianGrant: null },
        AT,
      ),
    ).toEqual({ resolved: false, reason: 'age_unknown' });
    expect(
      resolvePolicyForSubject(
        [version],
        {
          dateOfBirth: new Date('2010-01-01'),
          relationship: { kind: 'student', active: false },
          guardianGrant: null,
        },
        AT,
      ),
    ).toEqual({ resolved: false, reason: 'no_current_relationship' });
  });
});
