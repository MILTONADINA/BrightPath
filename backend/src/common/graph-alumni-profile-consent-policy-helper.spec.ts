import {
  ALUMNI_ACHIEVEMENT_MAX_CHARS,
  ALUMNI_ACHIEVEMENT_MAX_ENTRIES,
  ALUMNI_AUDIENCES,
  ALUMNI_BIO_MAX_CHARS,
  ALUMNI_PURPOSES,
  ALUMNI_VERSION_STREAMS,
  admitAlumniAggregate,
  assertsAwardFromAlumniInput,
  boundFreeText,
  canTransition,
  conversionGrantStates,
  escapeFreeText,
  grantStateAt,
  grantedFields,
  isConsentSource,
  isDiscoverable,
  isGrantEffective,
  projectAward,
  validateExternalLink,
  type FieldGrant,
} from './graph-alumni-profile-consent-policy-helper';

const T0 = new Date('2026-01-01T00:00:00Z');
const T1 = new Date('2026-06-01T00:00:00Z');
const T2 = new Date('2027-01-01T00:00:00Z');
const grant = (over: Partial<FieldGrant> = {}): FieldGrant => ({
  field: 'INDUSTRY',
  purpose: 'DIRECTORY',
  audience: 'STAFF',
  window_start: T0,
  window_end: T2,
  revoked_at: null,
  version: 1,
  ...over,
});

describe('BPB-ALUMNI-PROFILE-CONSENT', () => {
  it('policy input BP-BLUEPRINT-0684-AC-001 declares that a graduation or conversion creates no purpose grant and that absence reads as opt-out', () => {
    const states = conversionGrantStates();
    expect(Object.values(states).every((s) => s === 'NONE')).toBe(true);
    expect(Object.keys(states)).toEqual(
      expect.arrayContaining(['DIRECTORY', ...ALUMNI_PURPOSES]),
    );
    expect(grantStateAt(null, T1)).toBe('NONE');
    expect(isGrantEffective(null, T1)).toBe(false);
  });

  it('policy input BP-BLUEPRINT-0685-AC-001 rejects an institutional objective as a source of consent or disclosure', () => {
    expect(
      isConsentSource({ kind: 'INSTITUTION_OBJECTIVE', objective: 'giving' }),
    ).toBe(false);
    expect(
      isConsentSource({ kind: 'BOOLEAN_FLAG', flag: 'is_contactable' }),
    ).toBe(false);
    expect(isConsentSource({ kind: 'STAFF_ACTION', actorUserId: 'u' })).toBe(
      false,
    );
    expect(isConsentSource({ kind: 'SUBJECT_GRANT', alumniId: 'a' })).toBe(
      true,
    );
  });

  it('policy input BP-BLUEPRINT-0686-AC-001 requires tenant, leaf and purpose partition and immutable transition history for an aggregate and forbids timestamp authority', () => {
    const full = {
      tenant_id: 't',
      organization_id: 'o',
      identity_version: 1,
      purpose: 'DIRECTORY',
      transitions: [{ version: 1, actor_id: 'u' }],
    };
    expect(admitAlumniAggregate(full)).toEqual({ ok: true });
    expect(admitAlumniAggregate({ ...full, tenant_id: null })).toMatchObject({
      reason: 'tenant_missing',
    });
    expect(
      admitAlumniAggregate({ ...full, organization_id: '' }),
    ).toMatchObject({ reason: 'leaf_missing' });
    expect(admitAlumniAggregate({ ...full, purpose: 'ANY' })).toMatchObject({
      reason: 'purpose_partition_missing',
    });
    expect(
      admitAlumniAggregate({
        ...full,
        transitions: [{ version: 2, actor_id: 'u' }],
      }),
    ).toMatchObject({ reason: 'transition_history_missing' });
    // A row timestamp is not an input: the same grant is decided only by its
    // window and the evaluation instant.
    const g = { ...grant(), created_at: T2, updated_at: T2 } as FieldGrant;
    expect(isGrantEffective(g, T1)).toBe(true);
    expect(isGrantEffective(g, T2)).toBe(false);
  });

  it('policy input BP-BLUEPRINT-0687-AC-001 models an alumnus programme association as a scoped immutable award reference', () => {
    const facts = {
      award_ref: 'aw-1',
      tenant_id: 't',
      organization_id: 'o',
      student_id: 's',
      label: 'BSc',
      issued_period: '2025',
      immutable: true as const,
    };
    const link = { award_ref: 'aw-1', tenant_id: 't', organization_id: 'o' };
    expect(projectAward(facts, link)).toEqual({
      award_ref: 'aw-1',
      label: 'BSc',
      issued_period: '2025',
    });
    expect(
      projectAward(facts, { ...link, organization_id: 'other' }),
    ).toBeNull();
    expect(projectAward(null, link)).toBeNull();
    expect(assertsAwardFromAlumniInput({ degree_obtained: 'PhD' })).toEqual([
      'degree_obtained',
    ]);
  });

  it('policy input BP-BLUEPRINT-0688-AC-001 requires a per-field purpose grant for employment and coarse location', () => {
    const fields = grantedFields([grant()], 'STAFF', 'DIRECTORY', T1);
    expect([...fields]).toEqual(['INDUSTRY']);
    for (const f of ['EMPLOYER', 'OCCUPATION', 'CITY', 'COUNTRY'] as const) {
      expect(fields.has(f)).toBe(false);
    }
  });

  it('policy input BP-BLUEPRINT-0689-AC-001 keeps verified contact points in a separate purpose bound partition and validates external links', () => {
    expect(
      validateExternalLink('LINKEDIN', 'https://www.linkedin.com/in/a'),
    ).toMatchObject({ ok: true });
    expect(
      validateExternalLink('LINKEDIN', 'http://linkedin.com/in/a'),
    ).toEqual({ ok: false, reason: 'scheme' });
    expect(
      validateExternalLink('LINKEDIN', 'https://evil.example/in/a'),
    ).toEqual({ ok: false, reason: 'destination' });
    expect(validateExternalLink('TWITTER', 'https://x.com/a')).toEqual({
      ok: false,
      reason: 'destination_class_unapproved',
    });
    expect(
      validateExternalLink('LINKEDIN', 'javascript:alert(1)//linkedin.com'),
    ).toMatchObject({ ok: false });
  });

  it('policy input BP-BLUEPRINT-0690-AC-001 models four independent revocable purpose grants with default none and an audience window', () => {
    expect([...ALUMNI_PURPOSES]).toEqual([
      'MENTORSHIP',
      'RECRUITMENT',
      'RESEARCH',
      'FUNDRAISING',
    ]);
    expect(isConsentSource({ kind: 'DONATION', contributionId: 'c' })).toBe(
      false,
    );
    const g = grant();
    expect(grantStateAt(g, T1)).toBe('GRANTED');
    expect(grantStateAt({ ...g, revoked_at: T1 }, T1)).toBe('WITHDRAWN');
    expect(grantStateAt(g, T2)).toBe('EXPIRED');
  });

  it('policy input BP-BLUEPRINT-0691-AC-001 defaults a profile to private and versions every directory transition with actor authority and time', () => {
    expect(isDiscoverable(null, null, T1)).toBe(false);
    expect(canTransition('STAFF', 'NONE', 'PUBLISHED')).toBe(false);
    expect(canTransition('SUBJECT', 'NONE', 'PUBLISHED')).toBe(true);
    const pub = { state: 'PUBLISHED' as const, grant_version: 1 };
    expect(isDiscoverable(pub, grant(), T1)).toBe(true);
    expect(isDiscoverable(pub, grant({ version: 2 }), T1)).toBe(false);
    expect(isDiscoverable(pub, grant({ revoked_at: T0 }), T1)).toBe(false);
  });

  it('policy input BP-BLUEPRINT-0692-AC-001 authorizes every discoverable field by audience purpose and effective grant', () => {
    const grants = [
      grant(),
      grant({ field: 'EMPLOYER', audience: 'SAME_SCHOOL_ALUMNI' }),
      grant({ field: 'CITY', purpose: 'MENTORSHIP' }),
      grant({ field: 'COUNTRY', window_end: T1 }),
    ];
    expect([...grantedFields(grants, 'STAFF', 'DIRECTORY', T1)]).toEqual([
      'INDUSTRY',
    ]);
    expect(ALUMNI_AUDIENCES).not.toContain('PUBLIC');
  });

  it('policy input BP-BLUEPRINT-0693-AC-001 bounds and escapes biography and achievements and labels unverified achievements', () => {
    expect(
      boundFreeText('BIO', 'x'.repeat(ALUMNI_BIO_MAX_CHARS)),
    ).toMatchObject({ ok: true });
    expect(
      boundFreeText('BIO', 'x'.repeat(ALUMNI_BIO_MAX_CHARS + 1)),
    ).toMatchObject({ ok: false, reason: 'too_long' });
    expect(boundFreeText('BIO', '<script>alert(1)</script>')).toMatchObject({
      ok: false,
      reason: 'markup',
    });
    expect(boundFreeText('BIO', 'see ‮gnp.exe')).toMatchObject({
      ok: false,
      reason: 'bidi_control',
    });
    expect(
      boundFreeText(
        'ACHIEVEMENTS',
        Array(ALUMNI_ACHIEVEMENT_MAX_ENTRIES + 1).fill('a'),
      ),
    ).toMatchObject({ ok: false, reason: 'too_many' });
    expect(
      boundFreeText('ACHIEVEMENTS', [
        'a'.repeat(ALUMNI_ACHIEVEMENT_MAX_CHARS + 1),
      ]),
    ).toMatchObject({ ok: false });
    expect(escapeFreeText('a < b & "c"')).toBe('a &lt; b &amp; &quot;c&quot;');
  });

  it('policy input BP-BLUEPRINT-0694-AC-001 versions identity awards contacts and visibility as independent records', () => {
    expect(ALUMNI_VERSION_STREAMS).toEqual(
      expect.arrayContaining(['identity', 'awards', 'contacts', 'visibility']),
    );
    expect(new Set(ALUMNI_VERSION_STREAMS).size).toBe(
      ALUMNI_VERSION_STREAMS.length,
    );
  });
});
