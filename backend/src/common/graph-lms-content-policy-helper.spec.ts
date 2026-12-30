import {
  LMS_GUARDIAN_PURPOSE,
  externalResourceState,
  guardianAccessVerdict,
  isInertText,
  nextPublicationTransition,
  validateExternalResource,
  validateMaterialAnchor,
  validateMaterialMetadata,
  validateMaterialSource,
  type ExternalRegistryEntry,
  type LmsContentPolicy,
  type LmsGuardianGrant,
} from '../lms/lms-content.helper';
import {
  LMS_PARTITION_TABLES,
  admitLmsMigrations,
  type LmsMigrationFile,
} from '../lms/lms-migration-admission.helper';
import {
  enabledLmsCapabilities,
  LMS_CAPABILITIES,
} from './capabilities/lms-content.capabilities';

const POLICY: LmsContentPolicy = {
  categories: ['notes', 'worksheet'],
  locales: ['en', 'ar'],
  description_min_chars: 3,
  description_max_chars: 10,
  review_separation_required: true,
};

const ENTRY: ExternalRegistryEntry = {
  host: 'learn.example.org',
  allow_subdomains: false,
  path_prefix: '/courses',
  redirect_policy: 'none',
  tracking_params_allowed: false,
  age_safety_status: 'approved',
  accessibility_status: 'approved',
  link_status: 'available',
  alternative_url: 'https://alt.example.org/offline',
};

const refusal = (v: { ok: boolean; refusal?: string }) =>
  v.ok ? null : v.refusal;

describe('graph-lms-content policy helper', () => {
  it('FR-001: enabling materials enables no neighbouring capability', () => {
    const enabled = enabledLmsCapabilities([
      { capability: 'materials', enabled: true, outcome_id: 'OUT-1' },
    ]);
    expect(enabled).toEqual(['materials']);
    for (const other of LMS_CAPABILITIES.filter((c) => c !== 'materials')) {
      expect(enabled).not.toContain(other);
    }
  });

  it('FR-002: no profile row (a university taxonomy alone) enables nothing', () => {
    expect(enabledLmsCapabilities([])).toEqual([]);
  });

  it('FR-002: a row with no selected outcome, a disabled row or an unknown capability enables nothing', () => {
    expect(
      enabledLmsCapabilities([
        { capability: 'materials', enabled: true, outcome_id: '  ' },
        { capability: 'discussion', enabled: false, outcome_id: 'OUT-1' },
        { capability: 'quiz', enabled: true, outcome_id: 'OUT-1' },
      ]),
    ).toEqual([]);
  });

  it('BP-BLUEPRINT-0625-AC-001: Enable LMS materials while quizzes, recording and analytics stay unapproved', () => {
    const enabled = enabledLmsCapabilities([
      { capability: 'materials', enabled: true, outcome_id: 'OUT-1' },
    ]);
    expect(enabled).toEqual(['materials']);
    expect(enabled).not.toContain('assessment');
    expect(enabled).not.toContain('provider');
    expect(enabled).not.toContain('analytics');
  });

  it('BP-BLUEPRINT-0626-AC-001: Select a university taxonomy with no approved online-learning outcomes', () => {
    expect(enabledLmsCapabilities([])).toEqual([]);
    expect(
      enabledLmsCapabilities([
        { capability: 'discussion', enabled: true, outcome_id: 'OUT-7' },
      ]),
    ).toEqual(['discussion']);
  });

  it('FR-005: no anchor, both anchors, an incomplete composite and a cross-school pair are refused', () => {
    expect(refusal(validateMaterialAnchor({}))).toBe('ANCHOR_MISSING');
    expect(
      refusal(
        validateMaterialAnchor({
          course_id: 'c',
          class_id: 'k',
          subject_id: 's',
        }),
      ),
    ).toBe('ANCHOR_BOTH');
    expect(
      refusal(validateMaterialAnchor({ course_id: 'c', subject_id: 's' })),
    ).toBe('ANCHOR_BOTH');
    expect(refusal(validateMaterialAnchor({ class_id: 'k' }))).toBe(
      'ANCHOR_INCOMPLETE',
    );
    expect(refusal(validateMaterialAnchor({ subject_id: 's' }))).toBe(
      'ANCHOR_INCOMPLETE',
    );
    expect(
      refusal(
        validateMaterialAnchor({
          class_id: 'k',
          subject_id: 's',
          class_organization_id: 'X',
          subject_organization_id: 'Y',
        }),
      ),
    ).toBe('ANCHOR_CROSS_SCHOOL');
  });

  it('FR-005: exactly one anchor is accepted and the school is re-derived from the rows', () => {
    expect(validateMaterialAnchor({ course_id: 'c' })).toEqual({
      ok: true,
      value: { kind: 'course', organizationId: null },
    });
    expect(
      validateMaterialAnchor({
        class_id: 'k',
        subject_id: 's',
        class_organization_id: 'X',
        subject_organization_id: 'X',
      }),
    ).toEqual({
      ok: true,
      value: { kind: 'class_subject', organizationId: 'X' },
    });
  });

  it('BP-BLUEPRINT-0629-AC-001: Submit no anchor, both anchors or a cross-school class and subject', () => {
    expect(refusal(validateMaterialAnchor({}))).toBe('ANCHOR_MISSING');
    expect(
      refusal(
        validateMaterialAnchor({
          course_id: 'c',
          class_id: 'k',
          subject_id: 's',
        }),
      ),
    ).toBe('ANCHOR_BOTH');
    expect(
      refusal(
        validateMaterialAnchor({
          class_id: 'k',
          subject_id: 's',
          class_organization_id: 'X',
          subject_organization_id: 'Y',
        }),
      ),
    ).toBe('ANCHOR_CROSS_SCHOOL');
    expect(validateMaterialAnchor({ course_id: 'c' }).ok).toBe(true);
  });

  const base = { title: 'Fractions', category: 'notes' };

  it('FR-006: no content policy refuses (no default category list)', () => {
    expect(refusal(validateMaterialMetadata(base, null))).toBe(
      'POLICY_NOT_CONFIGURED',
    );
  });

  it('FR-006: a category outside the closed list is refused, an approved one accepted', () => {
    expect(
      refusal(
        validateMaterialMetadata(
          { ...base, category: 'misc-anything' },
          POLICY,
        ),
      ),
    ).toBe('CATEGORY_INVALID');
    expect(
      refusal(validateMaterialMetadata({ ...base, category: null }, POLICY)),
    ).toBe('CATEGORY_INVALID');
  });

  it('FR-006: a description at exactly the maximum is accepted and one more character is refused', () => {
    const ten = 'a'.repeat(10);
    const eleven = 'a'.repeat(11);
    expect(
      validateMaterialMetadata(
        { ...base, description: ten, description_locale: 'en' },
        POLICY,
      ).ok,
    ).toBe(true);
    expect(
      refusal(
        validateMaterialMetadata(
          { ...base, description: eleven, description_locale: 'en' },
          POLICY,
        ),
      ),
    ).toBe('DESCRIPTION_TOO_LONG');
  });

  it('FR-006: the bound counts characters, not UTF-16 units (mixed-script text)', () => {
    const arabic = 'مرحبا بك في'; // 11 code points
    expect(Array.from(arabic).length).toBe(11);
    expect(
      refusal(
        validateMaterialMetadata(
          { ...base, description: arabic, description_locale: 'ar' },
          POLICY,
        ),
      ),
    ).toBe('DESCRIPTION_TOO_LONG');
    const emoji = '😀'.repeat(10);
    expect(emoji.length).toBe(20);
    expect(
      validateMaterialMetadata(
        { ...base, description: emoji, description_locale: 'en' },
        POLICY,
      ).ok,
    ).toBe(true);
  });

  it('FR-006: the approved minimum and the localized-description rule apply', () => {
    expect(
      refusal(
        validateMaterialMetadata(
          { ...base, description: 'ab', description_locale: 'en' },
          POLICY,
        ),
      ),
    ).toBe('DESCRIPTION_TOO_SHORT');
    expect(
      refusal(
        validateMaterialMetadata(
          { ...base, description: 'long enough', description_locale: 'en' },
          { ...POLICY, description_max_chars: 20 },
        ),
      ),
    ).toBeNull();
    expect(
      refusal(
        validateMaterialMetadata(
          { ...base, description: 'abcdef', description_locale: 'xx' },
          POLICY,
        ),
      ),
    ).toBe('LOCALE_INVALID');
    expect(
      refusal(
        validateMaterialMetadata({ ...base, description: 'abcdef' }, POLICY),
      ),
    ).toBe('LOCALE_INVALID');
  });

  it('FR-006: script markup, bidi overrides and control characters are refused; right-to-left text is inert', () => {
    for (const unsafe of [
      '<script>alert(1)</script>',
      'x<img src=x>',
      '<!-- c -->',
      'a\u202Ebc',
      'a\u0000b',
      'a\u009Fb',
    ]) {
      expect(isInertText(unsafe)).toBe(false);
    }
    for (const inert of [
      'a < b',
      '5 > 3',
      'שלום עולם',
      'مرحبا',
      'line\nbreak',
    ]) {
      expect(isInertText(inert)).toBe(true);
    }
    expect(
      refusal(
        validateMaterialMetadata(
          { title: '<b>x</b>', category: 'notes' },
          POLICY,
        ),
      ),
    ).toBe('TEXT_UNSAFE');
  });

  it('BP-BLUEPRINT-0630-AC-001: Create material with an invalid category or an oversized unsafe description', () => {
    expect(
      refusal(
        validateMaterialMetadata(
          { ...base, category: 'misc-anything' },
          POLICY,
        ),
      ),
    ).toBe('CATEGORY_INVALID');
    expect(
      refusal(
        validateMaterialMetadata(
          {
            ...base,
            description: '<script>alert(1)</script>',
            description_locale: 'en',
          },
          POLICY,
        ),
      ),
    ).toBe('DESCRIPTION_TOO_LONG');
    expect(
      validateMaterialMetadata(
        { ...base, description: 'valid', description_locale: 'en' },
        POLICY,
      ),
    ).toEqual({
      ok: true,
      value: {
        category: 'notes',
        description: 'valid',
        description_locale: 'en',
      },
    });
  });

  const OBJECT = '3f2b8c1e-9d4a-4b7e-8c2f-1a2b3c4d5e6f';

  it('FR-008: never neither source, never both', () => {
    expect(refusal(validateMaterialSource({ material_type: 'video' }))).toBe(
      'SOURCE_MISSING',
    );
    expect(
      refusal(
        validateMaterialSource({
          material_type: 'video',
          file_url: '  ',
          external_url: '',
        }),
      ),
    ).toBe('SOURCE_MISSING');
    expect(
      refusal(
        validateMaterialSource({
          material_type: 'video',
          file_url: OBJECT,
          external_url: 'https://x.example/v',
        }),
      ),
    ).toBe('SOURCE_BOTH');
  });

  it('FR-008: the source must fit the type (an image is never a link, a link is never an object)', () => {
    expect(
      refusal(
        validateMaterialSource({
          material_type: 'image',
          external_url: 'https://x.example/i',
        }),
      ),
    ).toBe('SOURCE_TYPE_MISMATCH');
    expect(
      refusal(
        validateMaterialSource({ material_type: 'link', file_url: OBJECT }),
      ),
    ).toBe('SOURCE_TYPE_MISMATCH');
    expect(
      refusal(
        validateMaterialSource({
          material_type: 'unknown-type',
          external_url: 'https://x.example/i',
        }),
      ),
    ).toBe('SOURCE_TYPE_MISMATCH');
  });

  it('FR-008: an object source is an opaque file id, never a URL or a key', () => {
    expect(
      validateMaterialSource({ material_type: 'document', file_url: OBJECT }),
    ).toEqual({ ok: true, value: 'object' });
    expect(
      refusal(
        validateMaterialSource({
          material_type: 'document',
          file_url: 'https://x.example/f.pdf',
        }),
      ),
    ).toBe('SOURCE_OBJECT_REFERENCE_INVALID');
    expect(
      validateMaterialSource({
        material_type: 'video',
        external_url: 'https://x.example/v',
      }),
    ).toEqual({ ok: true, value: 'external' });
  });

  it('BP-BLUEPRINT-0632-AC-001: Set material type video with both an object and an external resource, or neither', () => {
    expect(
      refusal(
        validateMaterialSource({
          material_type: 'video',
          file_url: OBJECT,
          external_url: 'https://x.example/v',
        }),
      ),
    ).toBe('SOURCE_BOTH');
    expect(refusal(validateMaterialSource({ material_type: 'video' }))).toBe(
      'SOURCE_MISSING',
    );
    expect(
      validateMaterialSource({ material_type: 'video', file_url: OBJECT }).ok,
    ).toBe(true);
    expect(
      refusal(
        validateMaterialSource({
          material_type: 'image',
          external_url: 'https://x.example/i',
        }),
      ),
    ).toBe('SOURCE_TYPE_MISMATCH');
  });

  const ok = 'https://learn.example.org/courses/algebra';

  it('FR-007: the empty registry refuses every link (O-66-1)', () => {
    expect(refusal(validateExternalResource(ok, []))).toBe(
      'EXTERNAL_NOT_APPROVED',
    );
  });

  it('FR-007: an approved destination is accepted and normalised', () => {
    const verdict = validateExternalResource(ok, [ENTRY]);
    expect(verdict.ok && verdict.value.url).toBe(ok);
  });

  it('FR-007: malformed input, scheme, credentials and port are refused', () => {
    const cases: Array<[unknown, string]> = [
      [undefined, 'EXTERNAL_MALFORMED'],
      ['', 'EXTERNAL_MALFORMED'],
      ['not a url', 'EXTERNAL_MALFORMED'],
      [`${ok}\n`, 'EXTERNAL_MALFORMED'],
      [`${ok}/${'a'.repeat(2100)}`, 'EXTERNAL_MALFORMED'],
      ['http://learn.example.org/courses/a', 'EXTERNAL_SCHEME'],
      ['javascript:alert(1)', 'EXTERNAL_SCHEME'],
      ['https://u:p@learn.example.org/courses/a', 'EXTERNAL_CREDENTIALS'],
      ['https://learn.example.org:8443/courses/a', 'EXTERNAL_PORT'],
    ];
    for (const [input, expected] of cases) {
      expect(refusal(validateExternalResource(input, [ENTRY]))).toBe(expected);
    }
  });

  it('FR-007: a look-alike host, a sibling path and an undeclared subdomain are not approved', () => {
    for (const url of [
      'https://learn.example.org.evil.test/courses/a',
      'https://evil-learn.example.org/courses/a',
      'https://sub.learn.example.org/courses/a',
      'https://learn.example.org/coursesX/a',
      'https://learn.example.org/other',
    ]) {
      expect(refusal(validateExternalResource(url, [ENTRY]))).toBe(
        'EXTERNAL_NOT_APPROVED',
      );
    }
    expect(
      validateExternalResource('https://sub.learn.example.org/courses/a', [
        { ...ENTRY, allow_subdomains: true },
      ]).ok,
    ).toBe(true);
  });

  it('FR-007: tracking parameters and redirect parameters are refused', () => {
    for (const url of [
      `${ok}?utm_source=mail`,
      `${ok}?fbclid=abc`,
      `${ok}?GCLID=1`,
    ]) {
      expect(refusal(validateExternalResource(url, [ENTRY]))).toBe(
        'EXTERNAL_TRACKING',
      );
    }
    for (const url of [
      `${ok}?next=https://tracker.invalid/x`,
      `${ok}?redirect_uri=https://learn.example.org/courses/b`,
    ]) {
      expect(refusal(validateExternalResource(url, [ENTRY]))).toBe(
        'EXTERNAL_REDIRECT',
      );
    }
    // approved_only permits a redirect whose target is itself approved
    expect(
      validateExternalResource(
        `${ok}?next=https://learn.example.org/courses/b`,
        [{ ...ENTRY, redirect_policy: 'approved_only' }],
      ).ok,
    ).toBe(true);
    expect(
      refusal(
        validateExternalResource(`${ok}?next=https://tracker.invalid/x`, [
          { ...ENTRY, redirect_policy: 'approved_only' },
        ]),
      ),
    ).toBe('EXTERNAL_REDIRECT');
  });

  it('FR-007: an approved domain with a failed age/safety, accessibility or link check is refused', () => {
    expect(
      refusal(
        validateExternalResource(ok, [
          { ...ENTRY, age_safety_status: 'unreviewed' },
        ]),
      ),
    ).toBe('EXTERNAL_AGE_SAFETY');
    expect(
      refusal(
        validateExternalResource(ok, [
          { ...ENTRY, accessibility_status: 'refused' },
        ]),
      ),
    ).toBe('EXTERNAL_ACCESSIBILITY');
    expect(
      refusal(
        validateExternalResource(ok, [
          { ...ENTRY, link_status: 'unavailable' },
        ]),
      ),
    ).toBe('EXTERNAL_UNAVAILABLE');
  });

  it('FR-007: a stored link whose destination went stale is labelled unavailable with the approved alternative', () => {
    expect(externalResourceState(ok, [ENTRY])).toEqual({
      state: 'available',
      alternative_url: null,
    });
    expect(
      externalResourceState(ok, [{ ...ENTRY, link_status: 'unavailable' }]),
    ).toEqual({
      state: 'unavailable',
      alternative_url: 'https://alt.example.org/offline',
    });
    // no longer approved at all: unavailable, and no alternative is invented
    expect(externalResourceState(ok, [])).toEqual({
      state: 'unavailable',
      alternative_url: null,
    });
    expect(externalResourceState(null, [ENTRY]).state).toBe('unavailable');
  });

  it('US-66.4: validation never dereferences the URL (no outbound request)', () => {
    const fetchSpy = jest.spyOn(globalThis, 'fetch');
    validateExternalResource(`${ok}?next=https://tracker.invalid/x`, [ENTRY]);
    validateExternalResource(ok, [ENTRY]);
    expect(fetchSpy).not.toHaveBeenCalled();
    fetchSpy.mockRestore();
  });

  it('BP-BLUEPRINT-0631-AC-001: Supply an external resource that redirects to an unsafe tracking target', () => {
    expect(
      refusal(
        validateExternalResource(`${ok}?next=https://tracker.invalid/x`, [
          ENTRY,
        ]),
      ),
    ).toBe('EXTERNAL_REDIRECT');
    expect(
      refusal(
        validateExternalResource(ok, [
          { ...ENTRY, accessibility_status: 'unreviewed' },
        ]),
      ),
    ).toBe('EXTERNAL_ACCESSIBILITY');
    expect(
      externalResourceState(ok, [{ ...ENTRY, link_status: 'unavailable' }])
        .state,
    ).toBe('unavailable');
  });

  const request = {
    material_id: 'm1',
    organization_id: 'schoolA',
    student_id: 'stu1',
    guardian_user_id: 'g1',
    purpose: LMS_GUARDIAN_PURPOSE,
  };
  const grant: LmsGuardianGrant = {
    organization_id: 'schoolA',
    material_id: 'm1',
    student_id: 'stu1',
    guardian_user_id: 'g1',
    purpose: LMS_GUARDIAN_PURPOSE,
    projection: 'summary',
    revoked_at: null,
  };
  const facts = (over = {}) => ({
    profile_guardian_reads_enabled: true,
    relationship_current: true,
    grant,
    ...over,
  });

  it('FR-003: release 1 enables no guardian actor, so even a perfect grant is denied', () => {
    expect(
      refusal(
        guardianAccessVerdict(
          request,
          facts({ profile_guardian_reads_enabled: false }),
        ),
      ),
    ).toBe('GUARDIAN_NOT_ENABLED');
  });

  it('FR-003: a removed relationship, a missing, revoked, wrong-school, wrong-purpose or wrong-learner grant is denied', () => {
    expect(
      refusal(
        guardianAccessVerdict(request, facts({ relationship_current: false })),
      ),
    ).toBe('GUARDIAN_RELATIONSHIP_REMOVED');
    expect(
      refusal(guardianAccessVerdict(request, facts({ grant: null }))),
    ).toBe('GUARDIAN_GRANT_MISSING');
    expect(
      refusal(
        guardianAccessVerdict(
          request,
          facts({ grant: { ...grant, revoked_at: new Date() } }),
        ),
      ),
    ).toBe('GUARDIAN_GRANT_REVOKED');
    expect(
      refusal(
        guardianAccessVerdict(
          request,
          facts({ grant: { ...grant, organization_id: 'schoolB' } }),
        ),
      ),
    ).toBe('GUARDIAN_GRANT_WRONG_SCHOOL');
    expect(
      refusal(
        guardianAccessVerdict(
          request,
          facts({ grant: { ...grant, purpose: 'marketing' } }),
        ),
      ),
    ).toBe('GUARDIAN_GRANT_WRONG_PURPOSE');
    expect(
      refusal(
        guardianAccessVerdict(
          request,
          facts({ grant: { ...grant, student_id: 'stu2' } }),
        ),
      ),
    ).toBe('GUARDIAN_GRANT_WRONG_SUBJECT');
    expect(
      refusal(guardianAccessVerdict({ ...request, purpose: 'other' }, facts())),
    ).toBe('GUARDIAN_GRANT_WRONG_PURPOSE');
  });

  it('FR-003: a valid exact grant permits only its authorized projection', () => {
    expect(guardianAccessVerdict(request, facts())).toEqual({
      ok: true,
      value: { projection: 'summary' },
    });
    expect(
      guardianAccessVerdict(
        request,
        facts({ grant: { ...grant, projection: 'content' } }),
      ),
    ).toEqual({ ok: true, value: { projection: 'content' } });
  });

  it('BP-BLUEPRINT-0627-AC-001: Remove a guardian relationship before reading a published assignment or material', () => {
    expect(guardianAccessVerdict(request, facts()).ok).toBe(true);
    expect(
      refusal(
        guardianAccessVerdict(request, facts({ relationship_current: false })),
      ),
    ).toBe('GUARDIAN_RELATIONSHIP_REMOVED');
    expect(
      refusal(
        guardianAccessVerdict(
          request,
          facts({ grant: { ...grant, organization_id: 'wrong' } }),
        ),
      ),
    ).toBe('GUARDIAN_GRANT_WRONG_SCHOOL');
  });

  const input = {
    current_state: 'draft' as const,
    current_version_no: 1,
    base_version_no: 1,
    action: 'review' as const,
    actor_id: 'reviewer',
    uploaded_by: 'author',
    review_separation_required: true,
    uploader_authority_current: true,
  };

  it('FR-009: draft -> reviewed -> published -> withdrawn each append the next version', () => {
    const reviewed = nextPublicationTransition(input);
    expect(reviewed).toEqual({
      ok: true,
      value: { state: 'reviewed', version_no: 2 },
    });
    expect(
      nextPublicationTransition({
        ...input,
        current_state: 'reviewed',
        current_version_no: 2,
        base_version_no: 2,
        action: 'publish',
      }),
    ).toEqual({ ok: true, value: { state: 'published', version_no: 3 } });
    expect(
      nextPublicationTransition({
        ...input,
        current_state: 'published',
        current_version_no: 3,
        base_version_no: 3,
        action: 'withdraw',
      }),
    ).toEqual({ ok: true, value: { state: 'withdrawn', version_no: 4 } });
  });

  it('FR-009: a draft cannot be published without review; a withdrawn material re-enters through review', () => {
    expect(
      refusal(nextPublicationTransition({ ...input, action: 'publish' })),
    ).toBe('PUBLICATION_STATE_INVALID');
    expect(
      refusal(nextPublicationTransition({ ...input, action: 'withdraw' })),
    ).toBe('PUBLICATION_STATE_INVALID');
    expect(
      nextPublicationTransition({
        ...input,
        current_state: 'withdrawn',
        action: 'review',
      }).ok,
    ).toBe(true);
    expect(
      refusal(
        nextPublicationTransition({
          ...input,
          current_state: 'published',
          action: 'publish',
        }),
      ),
    ).toBe('PUBLICATION_STATE_INVALID');
  });

  it('FR-009: a stale base version loses the compare-and-set', () => {
    expect(
      refusal(nextPublicationTransition({ ...input, base_version_no: 0 })),
    ).toBe('PUBLICATION_BASE_VERSION_STALE');
  });

  it('FR-009: stale staff authority never advances a draft, but never blocks a withdrawal', () => {
    const stale = { ...input, uploader_authority_current: false };
    expect(refusal(nextPublicationTransition(stale))).toBe(
      'PUBLICATION_STAFF_AUTHORITY_STALE',
    );
    expect(
      refusal(
        nextPublicationTransition({
          ...stale,
          current_state: 'reviewed',
          action: 'publish',
        }),
      ),
    ).toBe('PUBLICATION_STAFF_AUTHORITY_STALE');
    expect(
      nextPublicationTransition({
        ...stale,
        current_state: 'published',
        action: 'withdraw',
      }).ok,
    ).toBe(true);
  });

  it('FR-009: where the school requires separation the author cannot review their own draft', () => {
    expect(
      refusal(nextPublicationTransition({ ...input, actor_id: 'author' })),
    ).toBe('PUBLICATION_REVIEWER_NOT_SEPARATE');
    expect(
      nextPublicationTransition({
        ...input,
        actor_id: 'author',
        review_separation_required: false,
      }).ok,
    ).toBe(true);
  });

  it('BP-BLUEPRINT-0633-AC-001: Withdraw material or revoke audience membership after publication', () => {
    const published = {
      ...input,
      current_state: 'published' as const,
      current_version_no: 3,
      base_version_no: 3,
      action: 'withdraw' as const,
    };
    expect(nextPublicationTransition(published)).toEqual({
      ok: true,
      value: { state: 'withdrawn', version_no: 4 },
    });
    expect(
      refusal(
        nextPublicationTransition({
          ...input,
          uploader_authority_current: false,
        }),
      ),
    ).toBe('PUBLICATION_STAFF_AUTHORITY_STALE');
  });

  it('BP-BLUEPRINT-0628-AC-001: Draft a migration exposing answer keys and moderation evidence in the ordinary LMS row', () => {
    // A self-contained chain (no I/O): the four protected partitions exist with
    // scope, RLS and a policy, so every finding below belongs to the draft alone.
    const partitions: LmsMigrationFile = {
      name: '20261110171436_lms_partitions.sql',
      sql: Object.values(LMS_PARTITION_TABLES)
        .map(
          (table) => `
            CREATE TABLE public.${table} (id uuid PRIMARY KEY, tenant_id uuid NOT NULL, organization_id uuid NOT NULL, version_no integer NOT NULL);
            ALTER TABLE public.${table} ENABLE ROW LEVEL SECURITY;
            CREATE POLICY ${table}_deny ON public.${table} FOR ALL TO anon, authenticated USING (false);`,
        )
        .join('\n'),
    };
    const draft = (sql: string): LmsMigrationFile[] => [
      partitions,
      { name: '20261110999999_draft_lms_marking.sql', sql },
    ];
    const missingFor = (sql: string, table: string) =>
      admitLmsMigrations(draft(sql)).findings.find((f) => f.table === table)
        ?.missing ?? [];

    // Given answer_key and moderation_evidence in an ordinary LMS row, with no RLS,
    // scope or version provenance: refused, and every gap is named.
    const exposed =
      'CREATE TABLE public.lms_marking (id uuid PRIMARY KEY, answer_key text, moderation_evidence text, created_at timestamptz, updated_at timestamptz);';
    expect(admitLmsMigrations(draft(exposed)).admitted).toBe(false);
    expect(missingFor(exposed, 'lms_marking')).toEqual(
      expect.arrayContaining([
        'scope:tenant_id',
        'scope:organization_id',
        'rls',
        'policy',
        'provenance',
        `partition:${LMS_PARTITION_TABLES.answer_key}`,
        `partition:${LMS_PARTITION_TABLES.moderation}`,
      ]),
    );

    // And created_at/updated_at (or a bare publication timestamp) can never be the
    // availability or publication authority of an otherwise scoped, RLS-protected row.
    const scoped = (columns: string) => `
      CREATE TABLE public.lms_marking (id uuid PRIMARY KEY, tenant_id uuid NOT NULL, organization_id uuid NOT NULL, ${columns});
      ALTER TABLE public.lms_marking ENABLE ROW LEVEL SECURITY;
      CREATE POLICY lms_marking_deny ON public.lms_marking FOR ALL TO anon, authenticated USING (false);`;
    expect(
      missingFor(
        scoped('created_at timestamptz, updated_at timestamptz'),
        'lms_marking',
      ),
    ).toEqual(['provenance']);
    expect(
      missingFor(
        scoped(
          'published_at timestamptz, created_at timestamptz, updated_at timestamptz',
        ),
        'lms_marking',
      ),
    ).toEqual(['provenance', 'timestamp-authority']);

    // The same aggregate, scoped, versioned and with the protected data moved to
    // the partitions, is admitted.
    const partitioned = draft(
      scoped(
        'version_no integer NOT NULL, intent_id uuid NOT NULL, created_at timestamptz',
      ),
    );
    expect(admitLmsMigrations(partitioned)).toEqual({
      admitted: true,
      findings: [],
    });
  });
});
