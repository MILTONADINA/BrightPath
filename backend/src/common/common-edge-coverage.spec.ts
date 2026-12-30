import { ForbiddenException, Logger, NotFoundException } from '@nestjs/common';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { PrismaService } from '../prisma/prisma.service';
import { IsDateOnOrAfter } from './is-date-on-or-after.decorator';
import { materializedPageWeight } from './materialization-limit.helper';
import {
  assertOrganizationInTenant,
  resolveTenantOrganizationId,
} from './organization-tenant-guard';
import {
  PG_UNDEFINED_COLUMN,
  PG_UNDEFINED_FUNCTION,
  PendingMigrationException,
  isMissingSchemaError,
  requireAppliedSchema,
} from './pending-schema.helper';
import { canonicalizePhone } from './phone-normalization.helper';
import { maskPhone, scrubPhoneNumbers } from './pii-mask.util';
import { insertOrCompensate, type StorageBucket } from './storage-object';
import { authorizeStudentTarget } from './student-target-access.helper';
import {
  appendCorrection,
  evaluateJourneyPackage,
  evaluateProfileMatrix,
  evaluateTokenChange,
  isProfileDiscoverable,
  planRestore,
} from './graph-ux-journeys-policy-helper';
import {
  UX41_CREDENTIAL_CANARY,
  ux41CleanTokenChange,
  ux41CompleteMatrix,
  ux41CompletePackage,
} from './ux-journeys/ux-journeys-anchors.spec-helper';
import {
  tenantDayStartUtc,
  tenantLocalDateInstantRange,
} from './tenant-timezone.util';
import {
  attachmentDisposition,
  selectContextEncoder,
  validateHeaderValue,
  validateNavigationUrl,
} from './security-content/context-encoders.helper';
import { matchRedirectTarget } from './security-content/redirect-allowlist.helper';
import { sanitizeRichText } from './security-content/rich-text-sanitizer.helper';
import { setDownloadHeaders } from './security-content/download-headers.helper';

class DateWindowDto {
  from?: string;

  @IsDateOnOrAfter('from')
  to?: string;
}

describe('common fail-closed edge contracts', () => {
  it('allows an omitted comparison field and names invalid date ordering', async () => {
    await expect(
      validate(plainToInstance(DateWindowDto, { to: '2026-08-25' })),
    ).resolves.toHaveLength(0);

    const errors = await validate(
      plainToInstance(DateWindowDto, {
        from: '2026-08-26',
        to: '2026-08-25',
      }),
    );
    expect(errors).toHaveLength(1);
    expect(errors[0].constraints).toEqual({
      isDateOnOrAfter: 'to must be on or after from',
    });
  });

  it('charges one row per item when no nested materializer is supplied', () => {
    expect(materializedPageWeight([{ id: 1 }, { id: 2 }, { id: 3 }])).toBe(3);
  });

  it('rejects an organization check without an immutable actor identity', async () => {
    await expect(
      assertOrganizationInTenant(
        {} as PrismaService,
        'tenant-1',
        'school-1',
        '',
        ['admin'],
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('resolves a tenant organization and rejects a tenant with none', async () => {
    const findMany = jest
      .fn()
      .mockResolvedValueOnce([{ id: 'school-1' }])
      .mockResolvedValueOnce([]);
    const prisma = {
      organizations: { findMany },
    } as unknown as PrismaService;
    await expect(resolveTenantOrganizationId(prisma, 'tenant-1')).resolves.toBe(
      'school-1',
    );
    await expect(
      resolveTenantOrganizationId(prisma, 'tenant-without-school'),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(findMany).toHaveBeenCalledWith({
      where: { tenant_id: 'tenant-1', type: { not: 'group' } },
      select: { id: true },
      take: 2,
    });
  });

  it('does not invent a leaf for a tenant with several schools', async () => {
    const prisma = {
      organizations: {
        findMany: jest
          .fn()
          .mockResolvedValue([{ id: 'school-1' }, { id: 'school-2' }]),
      },
    } as unknown as PrismaService;
    await expect(
      resolveTenantOrganizationId(prisma, 'group-tenant'),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('recognizes direct PostgreSQL missing table, column, and function states', () => {
    expect(isMissingSchemaError({ code: '42P01' })).toBe(true);
    expect(isMissingSchemaError({ code: PG_UNDEFINED_COLUMN })).toBe(true);
    expect(isMissingSchemaError({ code: PG_UNDEFINED_FUNCTION })).toBe(true);
    expect(
      isMissingSchemaError({
        code: 'P2010',
        meta: { code: PG_UNDEFINED_FUNCTION },
      }),
    ).toBe(true);
    expect(
      isMissingSchemaError(
        new Error('function public.pending_proof(uuid) does not exist'),
      ),
    ).toBe(true);
    expect(isMissingSchemaError({ code: '23505' })).toBe(false);
  });

  it('maps an absent queued function to the named fail-closed 503 boundary', async () => {
    const run = jest.fn().mockRejectedValue({
      code: 'P2010',
      meta: { code: PG_UNDEFINED_FUNCTION },
    });

    const failure = await requireAppliedSchema(
      'Authoritative finance relation proof',
      '20260826090000_finance_relation_coherence_materializations.sql',
      run,
    ).catch((error) => error);

    expect(run).toHaveBeenCalledTimes(1);
    expect(failure).toBeInstanceOf(PendingMigrationException);
    expect(failure.getStatus()).toBe(503);
    expect(failure.message).toContain('Authoritative finance relation proof');
    expect(failure.message).toContain(
      '20260826090000_finance_relation_coherence_materializations.sql',
    );
  });

  it('canonicalizes international prefixes without inventing country context', () => {
    expect(canonicalizePhone('00254 712 345 678', null)).toBe('+254712345678');
    expect(canonicalizePhone('0712 345 678', null)).toBeNull();
    expect(canonicalizePhone('712 345 678', 'KE')).toBe('+254712345678');
  });

  it('redacts digitless and separator-heavy phone-shaped text safely', () => {
    expect(maskPhone('---')).toBe('(none)');
    expect(scrubPhoneNumbers('provider token 1-----2 was rejected')).toBe(
      'provider token 1-----2 was rejected',
    );
  });

  it('keeps the original insert error when orphan cleanup itself throws', async () => {
    const bucket = {
      remove: jest.fn().mockRejectedValue(new Error('storage offline')),
    } as unknown as StorageBucket;
    const logger = { warn: jest.fn() };
    const insertError = new Error('database insert failed');

    await expect(
      insertOrCompensate(
        bucket,
        'tenant-1/object.pdf',
        () => Promise.reject(insertError),
        logger as unknown as Logger,
      ),
    ).rejects.toBe(insertError);
    expect(logger.warn).toHaveBeenCalledWith(
      'Orphan-blob cleanup failed for "tenant-1/object.pdf": Error: storage offline',
    );
  });

  it('hides a missing student and preserves an authorized guardian target', async () => {
    const students = { findFirst: jest.fn().mockResolvedValueOnce(null) };
    const guardians = { findFirst: jest.fn() };
    const prisma = { students, guardians } as unknown as PrismaService;
    const base = {
      tenantId: 'tenant-1',
      actorUserId: 'parent-1',
      studentId: 'student-1',
      authorizedRoleRows: [{ role: 'parent', organization_id: 'school-1' }],
      staffCapabilities: ['admin'],
    };
    await expect(authorizeStudentTarget(prisma, base)).rejects.toBeInstanceOf(
      NotFoundException,
    );

    students.findFirst.mockResolvedValue({
      id: 'student-1',
      organization_id: 'school-1',
      profile_id: 'student-profile',
    });
    guardians.findFirst.mockResolvedValue({ id: 'guardian-1' });
    await expect(authorizeStudentTarget(prisma, base)).resolves.toEqual({
      id: 'student-1',
      organizationId: 'school-1',
    });
  });

  it('falls back to UTC midnight for an invalid zone and validates calendar days', async () => {
    const now = new Date('2026-08-25T14:30:00.000Z');
    expect(tenantDayStartUtc('not/a-zone', now).toISOString()).toBe(
      '2026-08-25T00:00:00.000Z',
    );
    await expect(
      tenantLocalDateInstantRange(
        {} as never,
        'tenant-1',
        'not-a-date',
        undefined,
      ),
    ).rejects.toThrow('start_date must be a valid YYYY-MM-DD date');
  });
});

// Feature 79 D3 anchor (BP-BLUEPRINT-0423-AC-001): each output context uses its
// own reviewed handling; unsupported forms are refused, never "repaired".
describe('common edge coverage', () => {
  it('context encoders neutralize hostile rich text, javascript URLs, formula cells, off-site redirects and CR/LF header values', () => {
    const portal = [
      {
        surface: 'portal' as const,
        origin: 'https://portal.example.org',
        pathPrefix: '/reset-password',
      },
    ];

    // Rich text: script nodes, unknown marks and javascript: links are dropped.
    const rich = sanitizeRichText(
      {
        type: 'doc',
        content: [
          { type: 'script', text: 'alert(1)' },
          {
            type: 'paragraph',
            content: [
              {
                type: 'text',
                text: 'click',
                marks: [
                  { type: 'link', attrs: { href: 'javascript:alert(1)' } },
                  { type: 'onerror' },
                ],
              },
            ],
          },
        ],
      },
      { linkSurface: 'portal', linkDestinations: portal },
    );
    expect(rich.ok).toBe(true);
    if (!rich.ok) return;
    expect(JSON.stringify(rich.doc)).not.toMatch(/javascript:|script|onerror/i);
    expect(rich.report.droppedNodes).toContain('script');
    expect(rich.report.droppedAttributes).toContain('link.href');

    // HTML text: the framework-equivalent five-character escape.
    const html = selectContextEncoder('html_text').encode(
      '<img src=x onerror=alert(1)>',
    );
    expect(html).toEqual({ ok: true, value: expect.not.stringContaining('<') });

    // URL: javascript:, data:, unknown schemes and control characters refused.
    for (const url of [
      'javascript:alert(1)',
      'JaVaScRiPt:x',
      'data:text/html,x',
      'foo:bar',
      'https://a\u0000b',
    ]) {
      expect(validateNavigationUrl(url).ok).toBe(false);
    }
    expect(validateNavigationUrl('https://portal.example.org/x').ok).toBe(true);

    // CSV: formula cells are neutralised and quoted.
    for (const cell of [
      '=HYPERLINK("http://evil")',
      '+1',
      '-1+1',
      '@SUM(A1)',
    ]) {
      const out = selectContextEncoder('csv').encode(cell);
      expect(out.ok).toBe(true);
      if (out.ok) expect(out.value).not.toMatch(/^"[=+\-@]/);
    }

    // Redirect: the selector never falls back; the exact allowlist decides.
    expect(
      selectContextEncoder('redirect').encode(
        'https://portal.example.org/reset-password',
      ).ok,
    ).toBe(false);
    expect(
      matchRedirectTarget(
        'https://evil.example/reset-password',
        'portal',
        portal,
      ).allowed,
    ).toBe(false);
    expect(
      matchRedirectTarget(
        'https://portal.example.org@evil.example/',
        'portal',
        portal,
      ).allowed,
    ).toBe(false);
    expect(
      matchRedirectTarget(
        'https://portal.example.org/reset-password',
        'portal',
        [],
      ).allowed,
    ).toBe(false);
    expect(
      matchRedirectTarget(
        'https://portal.example.org/reset-password',
        'portal',
        portal,
      ).allowed,
    ).toBe(true);

    // Header: CR/LF refused, never stripped; downloads are always attachments.
    expect(validateHeaderValue('ok\r\nSet-Cookie: x=1')).toEqual({
      ok: false,
      reason: 'control_character',
    });
    const disposition = attachmentDisposition('"a";\r\nX: y.pdf');
    expect(disposition.startsWith('attachment; ')).toBe(true);
    expect(disposition).not.toMatch(/[\r\n]/);
    const set = jest.fn();
    expect(() =>
      setDownloadHeaders(
        { setHeader: set },
        { contentType: 'text/csv\r\nX: 1', filename: 'a.csv' },
      ),
    ).toThrow();
    expect(set).not.toHaveBeenCalled();
  });
});

// ---------------------------------------------------------------------------
// Feature 41 Test Coverage Map anchors (graph-ux-journeys D4).
// ---------------------------------------------------------------------------
describe('graph-ux-journeys D4 behaviour', () => {
  it('BP-PROFILE-AC-MATRIX-AC-001 Missing matrix cell or blanket N/A blocks acceptance', () => {
    const accepted = ux41CompleteMatrix();
    expect(evaluateProfileMatrix(accepted).accepted).toBe(true);

    // A cell evidenced against an older subject is stale; a missing scenario
    // class is named; each failure schedules exactly its own proof.
    const drifted = ux41CompleteMatrix();
    drifted.cells[0] = { ...drifted.cells[0], evidenceDigest: 'sha-old' };
    drifted.currentDigests = { 'BP-GLOBAL-AC-001': 'sha-new' };
    drifted.scenarios = drifted.scenarios.filter(
      (s) => s.scenario !== 'device.low_end_representative',
    );
    const verdict = evaluateProfileMatrix(drifted);
    expect(verdict.accepted).toBe(false);
    expect(verdict.failures).toEqual([
      { kind: 'stale_cell', ref: 'BP-GLOBAL-AC-001' },
      {
        kind: 'missing_scenario_evidence',
        ref: 'device.low_end_representative',
      },
    ]);
    expect(verdict.invalidatedClaims).toEqual(['claim-BP-GLOBAL-AC-001']);
    expect(verdict.scheduledProofs).toEqual([
      'FIRST_SCHOOL_PORTAL_V1:BP-GLOBAL-AC-001',
      'FIRST_SCHOOL_PORTAL_V1:device.low_end_representative',
    ]);
    // An unaccepted profile stays undiscoverable (fails closed).
    expect(isProfileDiscoverable('FIRST_SCHOOL_PORTAL_V1', [])).toBe(false);
  });

  it('BP-UX-JOURNEY-PACKAGE-AC-001 An incomplete journey package cannot authorize UI implementation', () => {
    const pkg = ux41CompletePackage();
    pkg.applicableOwnerRoles = ['legal', 'ux'];
    expect(evaluateJourneyPackage(pkg)).toMatchObject({
      authorizesUi: false,
      missing: ['approval.legal'],
      dependentUiTask: 'blocked',
    });
    pkg.approvals = [
      ...(pkg.approvals ?? []),
      { role: 'legal', approverId: 'counsel-1' },
    ];
    expect(evaluateJourneyPackage(pkg).dependentUiTask).toBe('unblocked');

    // Removing a required adverse state re-blocks the dependent UI task.
    pkg.wireframes = (pkg.wireframes ?? []).filter(
      (w) => w.stateId !== 'error',
    );
    expect(evaluateJourneyPackage(pkg)).toMatchObject({
      authorizesUi: false,
      missing: ['state.error'],
    });
  });

  it('BP-UX-NATIVE-TOKENS-AC-001 A shared token change keeps native semantics and credentials separate', () => {
    const lowContrast = ux41CleanTokenChange();
    lowContrast.tokens[0] = {
      ...lowContrast.tokens[0],
      values: { ...lowContrast.tokens[0].values, dark: '#222222' },
    };
    expect(
      evaluateTokenChange(lowContrast, UX41_CREDENTIAL_CANARY).failures,
    ).toEqual([{ kind: 'inaccessible_variant', ref: 'body-text.dark' }]);

    const missingVariant = ux41CleanTokenChange();
    missingVariant.tokens[1] = {
      ...missingVariant.tokens[1],
      values: { light: '#ffffff', dark: '#121212' },
    };
    expect(
      evaluateTokenChange(missingVariant, UX41_CREDENTIAL_CANARY).failures,
    ).toEqual([{ kind: 'missing_variant', ref: 'body-text.high_contrast' }]);

    const credentialToken = ux41CleanTokenChange();
    credentialToken.tokens.push({
      name: 'auth.refresh.slot',
      category: 'storage',
      values: {},
    });
    expect(
      evaluateTokenChange(credentialToken, UX41_CREDENTIAL_CANARY)
        .failures.map((f) => f.kind)
        .sort(),
    ).toEqual(['credential_coupling', 'non_semantic_category']);
  });

  it('BP-UX-STATUS-CORRECTION-AC-001 Durable intent survives process death and committed corrections are versioned', () => {
    const now = Date.UTC(2026, 10, 12, 9, 0, 0);
    const records = [
      {
        intentId: 'a',
        catalogueOperationId: 'ATTENDANCE_MARK',
        status: 'syncing' as const,
        createdAtMs: now - 90_000,
      },
      {
        intentId: 'b',
        catalogueOperationId: 'GRADE_ENTER',
        status: 'indeterminate' as const,
        createdAtMs: now - 10_000,
      },
      {
        intentId: 'c',
        catalogueOperationId: 'ATTENDANCE_MARK',
        status: 'committed' as const,
        createdAtMs: now - 5_000,
      },
    ];
    const plan = planRestore(records, now);
    expect(plan.hiddenPendingCount).toBe(0);
    expect(
      plan.restored.map((r) => [
        r.semanticStatus,
        r.recoveryAction,
        r.presentsAsSaved,
      ]),
    ).toEqual([
      ['pending', 'wait_for_sync', false],
      ['indeterminate', 'reconcile_outcome', false],
      ['committed', 'none', true],
    ]);
    expect(plan.restored[0]).toMatchObject({
      textStatus: 'Waiting to sync, on this device only',
      ageSeconds: 90,
    });
    expect(plan.announcements).toEqual(['2 items not yet saved']);

    const revoked = planRestore(records, now, true);
    expect(revoked.restored.map((r) => r.semanticStatus)).toEqual([
      'quarantined',
      'quarantined',
      'committed',
    ]);

    const committed = {
      versionId: 'g1',
      aggregate: 'grade' as const,
      recordId: 'grade-1',
      version: 1,
      priorVersionId: null,
      reason: null,
      actorId: 'teacher-1',
      authority: null,
      snapshot: { mark: '61' },
    };
    const history = Object.freeze([committed]);
    const base = {
      newVersionId: 'g2',
      actorId: 'teacher-1',
      actorAuthorized: true,
      snapshot: { mark: '67' },
    };
    expect(
      appendCorrection(history, {
        ...base,
        reason: ' ',
        authority: 'cap:GRADE_CORRECT',
      }),
    ).toEqual({ ok: false, refusal: 'reason_required' });
    expect(
      appendCorrection(history, { ...base, reason: 'marking error' }),
    ).toEqual({ ok: false, refusal: 'authority_required' });
    const ok = appendCorrection(history, {
      ...base,
      reason: 'marking error',
      authority: 'cap:GRADE_CORRECT',
    });
    expect(
      ok.ok && ok.history.map((v) => [v.version, v.priorVersionId]),
    ).toEqual([
      [1, null],
      [2, 'g1'],
    ]);
    expect(history).toEqual([committed]);
  });
});
