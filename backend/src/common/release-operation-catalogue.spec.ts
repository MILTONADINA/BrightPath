import {
  BOOT_ROUTE_KINDS,
  callbackVerdict,
  supportedOperationList,
  CatalogueEntry,
  CompiledBinding,
  OPERATION_CLASSES,
  gateOperation,
  indexCatalogue,
  missingBootRouteKinds,
  revalidateAtEffectTime,
  validateCatalogue,
  validateCatalogueEntry,
} from './release-operation-catalogue.helper';

const ARTIFACT = 'backend@sha256:test-artifact';

function entry(
  id: string,
  binding: string,
  over: Partial<CatalogueEntry> = {},
): CatalogueEntry {
  return {
    catalogue_operation_id: id,
    operation_class: 'BUSINESS_HTTP',
    artifact_member: ARTIFACT,
    binding,
    client_versions: ['portal@1'],
    requirement_id: 'BP-RELEASE-OPERATIONS-001',
    acceptance_ids: ['BP-RELEASE-AC-005'],
    scope_kind: 'TENANT_SCHOOL',
    dependencies: [],
    data_class: 'internal',
    effect_class: 'NONE',
    idempotency: 'NONE',
    gates: ['profile'],
    audit_policy: 'deny-audited',
    signals: ['operation_gate_denied_total'],
    recovery_path: 'runbook:emergency-disable',
    purpose: 'read attendance',
    resource_scope: 'tenant+school',
    duty_separation: 'none-required',
    projection: 'attendance.summary',
    effect_time_revalidation: ['ENTITLEMENT', 'PROFILE'],
    semantic_digest: `d:${id}`,
    ...over,
  };
}

const bootEntries = BOOT_ROUTE_KINDS.map((kind, i) =>
  entry(`boot.meta.${kind.toLowerCase()}`, `GET /boot/${i}`, {
    operation_class: 'PUBLIC',
    boot_route_kind: kind,
    boot_rule: 'TCB_ONLY',
    scope_kind: 'CONTROL_PLANE',
  }),
);

function compiledOf(entries: CatalogueEntry[]): CompiledBinding[] {
  return entries.map((e) => ({
    binding: e.binding,
    artifact_member: e.artifact_member,
  }));
}

describe('FR-007 closed catalogue gives every operation class one immutable id', () => {
  it('FR-007 accepts a complete catalogue covering every operation class', () => {
    const entries = OPERATION_CLASSES.map((cls, i) =>
      entry(`op.class.c${i}`, `POST /op/${i}`, {
        operation_class: cls,
        boot_route_kind: BOOT_ROUTE_KINDS[i % BOOT_ROUTE_KINDS.length],
        boot_rule:
          cls === 'PROVIDER_CALLBACK'
            ? 'PROVIDER_AUTHENTICATED'
            : 'MANIFEST_ADMITTED',
        ...(cls === 'PROVIDER_CALLBACK'
          ? {
              idempotency: 'INTENT_ID' as const,
              effect_class: 'ZERO_OR_ONE' as const,
              gates: ['profile', 'tenant-correlation'],
            }
          : {}),
      }),
    );
    const verdict = validateCatalogue(entries, compiledOf(entries), [ARTIFACT]);
    expect(verdict.findings).toEqual([]);
    expect(verdict.ok).toBe(true);
    expect(verdict.canonical_ids).toHaveLength(OPERATION_CLASSES.length);
  });

  it('FR-007 rejects an id that is not an immutable dotted identity', () => {
    const findings = validateCatalogueEntry(entry('Sync', 'POST /sync/x'));
    expect(findings.map((f) => f.detail)).toContain('catalogue_operation_id');
  });
});

describe('FR-008 build and startup fail closed on defective mappings', () => {
  const a = entry('op.att.read', 'GET /attendance/:id');
  const b = entry('op.att.list', 'GET /attendance');

  it('FR-008 missing mapping: a compiled binding without an entry fails', () => {
    const v = validateCatalogue([a], compiledOf([a, b]), [ARTIFACT]);
    expect(v.ok).toBe(false);
    expect(v.findings).toContainEqual({
      defect: 'MISSING_MAPPING',
      subject: b.binding,
    });
  });

  it('FR-008 duplicate id and duplicate binding fail', () => {
    const v = validateCatalogue([a, { ...a }], compiledOf([a]), [ARTIFACT]);
    expect(v.findings.map((f) => f.defect)).toEqual(
      expect.arrayContaining(['DUPLICATE_ID', 'DUPLICATE_BINDING']),
    );
  });

  it('FR-008 unrecognized, family-only and wrong-artifact mappings fail', () => {
    const family = entry('op.att.family', 'GET /attendance/*');
    const wrong = entry('op.att.other', 'GET /other', {
      artifact_member: 'portal@x',
    });
    const v = validateCatalogue([a, family, wrong], compiledOf([a]), [
      ARTIFACT,
    ]);
    const defects = v.findings.map((f) => f.defect);
    expect(defects).toEqual(
      expect.arrayContaining([
        'UNRECOGNIZED_BINDING',
        'FAMILY_ONLY_BINDING',
        'WRONG_ARTIFACT',
      ]),
    );
  });

  it('FR-008 cyclic and unknown dependencies fail', () => {
    const x = entry('op.dep.x', 'GET /x', { dependencies: ['op.dep.y'] });
    const y = entry('op.dep.y', 'GET /y', {
      dependencies: ['op.dep.x', 'op.dep.ghost'],
    });
    const v = validateCatalogue([x, y], compiledOf([x, y]), [ARTIFACT]);
    const defects = v.findings.map((f) => f.defect);
    expect(defects).toEqual(
      expect.arrayContaining(['CYCLIC_DEPENDENCY', 'UNKNOWN_DEPENDENCY']),
    );
  });

  it('FR-008 aliases share an id only with identical semantics', () => {
    const alias = entry('op.att.read', 'GET /v2/attendance/:id');
    expect(
      validateCatalogue([a, alias], compiledOf([a, alias]), [ARTIFACT]).ok,
    ).toBe(true);
    const drift = { ...alias, semantic_digest: 'different' };
    const v = validateCatalogue([a, drift], compiledOf([a, drift]), [ARTIFACT]);
    expect(v.findings.map((f) => f.defect)).toContain('ALIAS_SEMANTICS_DIFFER');
  });

  it('FR-008 an unlisted neighbouring route inherits no permission', () => {
    const catalogue = indexCatalogue([a]);
    const admitted = new Set([a.catalogue_operation_id]);
    expect(
      gateOperation({ binding: a.binding, catalogue, admitted }).allow,
    ).toBe(true);
    const neighbour = gateOperation({
      binding: 'GET /attendance/:id/export',
      catalogue,
      admitted,
    });
    expect(neighbour).toEqual({
      allow: false,
      code: 'RELEASE.OPERATION.DISABLED',
      reason: 'UNLISTED_BINDING',
    });
  });

  it('FR-008 indexCatalogue refuses a duplicated binding', () => {
    expect(() => indexCatalogue([a, { ...a }])).toThrow('duplicated');
  });
});

describe('FR-009 authorization contract and effect-time revalidation', () => {
  it.each([
    'purpose',
    'resource_scope',
    'duty_separation',
    'projection',
  ] as const)('FR-009 refuses an entry missing %s', (field) => {
    const findings = validateCatalogueEntry(
      entry('op.x.y', 'GET /x', { [field]: '' }),
    );
    expect(findings).toContainEqual({
      defect: 'MISSING_AUTHORIZATION_CONTRACT',
      subject: 'op.x.y',
      detail: field,
    });
  });

  it('FR-009 refuses an entry without effect-time revalidation', () => {
    const findings = validateCatalogueEntry(
      entry('op.x.y', 'GET /x', { effect_time_revalidation: [] }),
    );
    expect(findings.map((f) => f.detail)).toContain('effect_time_revalidation');
  });

  const valid = {
    entitlement_valid: true,
    relationship_valid: true,
    profile_valid: true,
    provider_gate_open: true,
    effect_initiated: false,
  };

  it('FR-009 revoked entitlement after queueing denies before effect', () => {
    const e = entry('op.pay.start', 'POST /pay', {
      effect_time_revalidation: ['ENTITLEMENT', 'PROVIDER_GATE'],
    });
    expect(revalidateAtEffectTime(e, valid)).toEqual({ decision: 'PROCEED' });
    expect(
      revalidateAtEffectTime(e, { ...valid, provider_gate_open: false }),
    ).toEqual({
      decision: 'DENY_BEFORE_EFFECT',
      failed: ['PROVIDER_GATE'],
    });
  });

  it('FR-009 an initiated payment is reconcilable only through the reconciliation class', () => {
    const revoked = { ...valid, profile_valid: false, effect_initiated: true };
    const business = entry('op.pay.start', 'POST /pay', {
      effect_time_revalidation: ['PROFILE'],
    });
    const reconcile = entry('op.pay.reconcile', 'POST /pay/reconcile', {
      operation_class: 'RECONCILIATION_RECOVERY',
      effect_time_revalidation: ['PROFILE'],
    });
    expect(revalidateAtEffectTime(business, revoked).decision).toBe(
      'DENY_BEFORE_EFFECT',
    );
    expect(revalidateAtEffectTime(reconcile, revoked).decision).toBe(
      'RECONCILE_ONLY',
    );
  });

  it('FR-009 an entry with no declared revalidation never proceeds', () => {
    const e = entry('op.x.y', 'GET /x', { effect_time_revalidation: [] });
    expect(revalidateAtEffectTime(e, valid).decision).toBe(
      'DENY_BEFORE_EFFECT',
    );
  });
});

describe('FR-012 boot and meta routes carry an explicit class and rule', () => {
  it('FR-012 an unclassed public, callback or reconciliation entry is refused', () => {
    for (const cls of [
      'PUBLIC',
      'PROVIDER_CALLBACK',
      'RECONCILIATION_RECOVERY',
      'RELEASE_CONTROL',
    ] as const) {
      const findings = validateCatalogueEntry(
        entry('op.boot.x', 'GET /h', { operation_class: cls }),
      );
      expect(findings.map((f) => f.defect)).toContain('BOOT_ROUTE_UNCLASSED');
    }
  });

  it('FR-012 every boot route kind must be present', () => {
    expect(missingBootRouteKinds(bootEntries)).toEqual([]);
    expect(missingBootRouteKinds(bootEntries.slice(1))).toEqual([
      BOOT_ROUTE_KINDS[0],
    ]);
  });
});

describe('US-39.3 only individually declared operations can be executed', () => {
  const pub = entry('op.lead.submit', 'POST /leads', {
    operation_class: 'PUBLIC',
    boot_route_kind: 'LEAD',
    boot_rule: 'PRE_PRINCIPAL_THROTTLED',
    effect_class: 'ZERO_OR_ONE',
    idempotency: 'INTENT_ID',
  });
  const job = entry('op.job.drain', 'job:outbox-drain', {
    operation_class: 'SCHEDULED_JOB',
  });
  const file = entry('op.file.put', 'PUT /files/:id', {
    operation_class: 'FILE_BYTE_CONTROL',
  });
  const rec = entry('op.rec.pay', 'POST /reconcile/pay', {
    operation_class: 'RECONCILIATION_RECOVERY',
    boot_route_kind: 'RECONCILIATION',
    boot_rule: 'RECONCILE_INITIATED_ONLY',
  });
  const all = [pub, job, file, rec];

  it('US-39.3 deleting one mapping per class fails the build', () => {
    expect(validateCatalogue(all, compiledOf(all), [ARTIFACT]).ok).toBe(true);
    for (const removed of all) {
      const kept = all.filter((e) => e !== removed);
      const v = validateCatalogue(kept, compiledOf(all), [ARTIFACT]);
      expect(v.ok).toBe(false);
      expect(v.findings).toContainEqual({
        defect: 'MISSING_MAPPING',
        subject: removed.binding,
      });
    }
  });

  it('US-39.3 the deleted mapping is denied on direct call', () => {
    const catalogue = indexCatalogue([pub, job, rec]);
    const admitted = new Set(all.map((e) => e.catalogue_operation_id));
    expect(
      gateOperation({ binding: file.binding, catalogue, admitted }).allow,
    ).toBe(false);
  });

  it('US-39.3 tenant-disabled, metadata-missing and unadmitted operations are denied', () => {
    const broken = { ...job, purpose: '' };
    const catalogue = indexCatalogue([pub, broken, file]);
    const admitted = new Set([
      pub.catalogue_operation_id,
      broken.catalogue_operation_id,
    ]);
    expect(
      gateOperation({
        binding: pub.binding,
        catalogue,
        admitted,
        tenant_disabled: new Set([pub.catalogue_operation_id]),
      }),
    ).toMatchObject({ allow: false, reason: 'TENANT_DISABLED' });
    expect(
      gateOperation({ binding: broken.binding, catalogue, admitted }),
    ).toMatchObject({ allow: false, reason: 'METADATA_MISSING' });
    expect(
      gateOperation({ binding: file.binding, catalogue, admitted }),
    ).toMatchObject({ allow: false, reason: 'NOT_ADMITTED' });
  });

  it('US-39.3 with the release authority unavailable nothing is executable', () => {
    const catalogue = indexCatalogue(all);
    expect(
      gateOperation({ binding: pub.binding, catalogue, admitted: null }),
    ).toEqual({
      allow: false,
      code: 'RELEASE.AUTHORITY.UNAVAILABLE',
      reason: 'AUTHORITY_UNAVAILABLE',
    });
  });

  it('US-39.3 a mutating entry without intent idempotency or with an unbounded graph is refused', () => {
    expect(
      validateCatalogueEntry({ ...pub, idempotency: 'NONE' }).map(
        (f) => f.detail,
      ),
    ).toContain('idempotency');
    expect(
      validateCatalogueEntry({ ...pub, effect_class: 'BOUNDED_GRAPH' }).map(
        (f) => f.defect,
      ),
    ).toContain('UNBOUNDED_EFFECT');
  });
});

describe('BPA-TYPED-OFFLINE D3', () => {
  const pub = entry('op.lead.submit', 'POST /leads', {
    operation_class: 'PUBLIC',
    boot_route_kind: 'LEAD',
    boot_rule: 'PRE_PRINCIPAL_THROTTLED',
  });
  const job = entry('op.job.drain', 'job:outbox-drain', {
    operation_class: 'SCHEDULED_JOB',
  });
  const file = entry('op.file.put', 'PUT /files/:id', {
    operation_class: 'FILE_BYTE_CONTROL',
  });
  const rec = entry('op.rec.pay', 'POST /reconcile/pay', {
    operation_class: 'RECONCILIATION_RECOVERY',
    boot_route_kind: 'RECONCILIATION',
    boot_rule: 'RECONCILE_INITIATED_ONLY',
  });
  const callback = entry('op.pay.callback', 'POST /payments/callback', {
    operation_class: 'PROVIDER_CALLBACK',
    boot_route_kind: 'CALLBACK',
    boot_rule: 'PROVIDER_AUTHENTICATED',
    idempotency: 'INTENT_ID',
    effect_class: 'ZERO_OR_ONE',
    gates: ['profile', 'tenant-correlation'],
  });
  const exportOp = entry('op.export.csv', 'GET /exports/:id', {
    operation_class: 'EXPORT_DOWNLOAD',
  });
  const control = entry(
    'release.control.disable',
    'POST /release-control/emergency-disable',
    {
      operation_class: 'RELEASE_CONTROL',
      boot_route_kind: 'EMERGENCY_DISABLE',
      boot_rule: 'OPERATOR_LOCAL_POLICY',
      effect_class: 'ZERO_OR_ONE',
      idempotency: 'INTENT_ID',
    },
  );
  const all = [pub, job, file, rec, callback, exportOp, control];

  it('BP-RELEASE-AC-005: every operation class is catalogued; neighbouring routes grant nothing', () => {
    expect(validateCatalogue(all, compiledOf(all), [ARTIFACT]).ok).toBe(true);
    const defects: CatalogueEntry[][] = [
      [...all, { ...job }],
      [...all, entry('op.fam.all', 'GET /files/*')],
      [...all, entry('op.cyc.a', 'GET /a', { dependencies: ['op.cyc.a'] })],
      [...all.slice(1), { ...pub, artifact_member: 'portal@x' }],
      [
        ...all,
        entry('op.dep.miss', 'GET /dep', { dependencies: ['op.ghost.x'] }),
      ],
    ];
    for (const set of defects)
      expect(validateCatalogue(set, compiledOf(set), [ARTIFACT]).ok).toBe(
        false,
      );
    const catalogue = indexCatalogue(all);
    const admitted = new Set(all.map((e) => e.catalogue_operation_id));
    expect(
      gateOperation({ binding: 'PUT /files/:id/acl', catalogue, admitted })
        .allow,
    ).toBe(false);
  });

  it('BP-BLUEPRINT-0020-R01-AC-001: deleted catalogue mapping rejects admission (operations)', () => {
    for (const removed of [pub, job, file, rec]) {
      const v = validateCatalogue(
        all.filter((e) => e !== removed),
        compiledOf(all),
        [ARTIFACT],
      );
      expect(v.findings).toContainEqual({
        defect: 'MISSING_MAPPING',
        subject: removed.binding,
      });
    }
  });

  it('BP-BLUEPRINT-0129-R01-AC-001: entry missing purpose, scope, duty separation, projection or revalidation is refused', () => {
    for (const over of [
      { purpose: '' },
      { resource_scope: '' },
      { duty_separation: '' },
      { projection: '' },
      { effect_time_revalidation: [] },
    ]) {
      const broken = { ...job, ...over } as CatalogueEntry;
      expect(validateCatalogueEntry(broken).map((f) => f.defect)).toContain(
        'MISSING_AUTHORIZATION_CONTRACT',
      );
      const catalogue = indexCatalogue([broken]);
      expect(
        gateOperation({
          binding: broken.binding,
          catalogue,
          admitted: new Set([broken.catalogue_operation_id]),
        }).allow,
      ).toBe(false);
    }
  });

  it('BP-BLUEPRINT-0137-R01-AC-001: tenant-disabled or metadata-missing published operation is denied', () => {
    const catalogue = indexCatalogue([pub, { ...file, audit_policy: '' }]);
    const admitted = new Set([
      pub.catalogue_operation_id,
      file.catalogue_operation_id,
    ]);
    expect(
      gateOperation({
        binding: pub.binding,
        catalogue,
        admitted,
        tenant_disabled: new Set([pub.catalogue_operation_id]),
      }).allow,
    ).toBe(false);
    expect(
      gateOperation({ binding: file.binding, catalogue, admitted }).allow,
    ).toBe(false);
  });

  it('BP-BLUEPRINT-0141-R02-AC-001: public webhook still needs provider authentication, tenant correlation and idempotency', () => {
    expect(validateCatalogueEntry(callback)).toEqual([]);
    expect(
      validateCatalogueEntry({
        ...callback,
        boot_rule: 'PRE_PRINCIPAL_THROTTLED',
      }).map((f) => f.defect),
    ).toContain('CALLBACK_UNAUTHENTICATED');
    expect(
      validateCatalogueEntry({ ...callback, gates: ['profile'] }).map(
        (f) => f.defect,
      ),
    ).toContain('CALLBACK_UNAUTHENTICATED');
    expect(
      callbackVerdict({
        provider_signature_valid: false,
        tenant_correlated: true,
        event_already_recorded: false,
      }),
    ).toBe('DENY');
    expect(
      callbackVerdict({
        provider_signature_valid: true,
        tenant_correlated: false,
        event_already_recorded: false,
      }),
    ).toBe('DENY');
    expect(
      callbackVerdict({
        provider_signature_valid: true,
        tenant_correlated: true,
        event_already_recorded: true,
      }),
    ).toBe('REPLAY_NO_EFFECT');
    expect(
      callbackVerdict({
        provider_signature_valid: true,
        tenant_correlated: true,
        event_already_recorded: false,
      }),
    ).toBe('APPLY');
  });

  it('BP-BLUEPRINT-0247-R01-AC-001: finance parent, route or SDK does not enable invoicing, settlement or a provider operation', () => {
    const invoice = entry('finance.invoice.create', 'POST /finance/invoices', {
      effect_class: 'ZERO_OR_ONE',
      idempotency: 'INTENT_ID',
    });
    const settle = entry(
      'finance.settlement.manual',
      'POST /finance/settlements',
      { effect_class: 'ZERO_OR_ONE', idempotency: 'INTENT_ID' },
    );
    const catalogue = indexCatalogue([invoice, settle]);
    const parentOnly = new Set(['finance', 'finance.*']);
    expect(
      gateOperation({
        binding: invoice.binding,
        catalogue,
        admitted: parentOnly,
      }).allow,
    ).toBe(false);
    expect(
      gateOperation({
        binding: settle.binding,
        catalogue,
        admitted: parentOnly,
      }).allow,
    ).toBe(false);
    expect(
      gateOperation({
        binding: invoice.binding,
        catalogue,
        admitted: new Set([invoice.catalogue_operation_id]),
      }).allow,
    ).toBe(true);
  });

  it('BP-BLUEPRINT-0321-R01-AC-001: documentation row for an offline timetable is not a supported operation', () => {
    const admitted = new Set([
      'timetable.offline.view',
      pub.catalogue_operation_id,
    ]);
    expect(supportedOperationList([pub], admitted)).toEqual([
      pub.catalogue_operation_id,
    ]);
  });

  it('BP-BLUEPRINT-0336-R02-AC-001: missing, expired or invalidly signed profile and rollback expose nothing', () => {
    const catalogue = indexCatalogue(all);
    for (const admitted of [null, new Set<string>()]) {
      for (const e of all)
        expect(
          gateOperation({ binding: e.binding, catalogue, admitted }).allow,
        ).toBe(false);
      expect(supportedOperationList(all, admitted)).toEqual([]);
    }
  });

  it("BP-BLUEPRINT-0356-R01-AC-001: search, deep link or SDK cannot expose an unsupported country's operation", () => {
    const foreign = entry('fees.mobile_money.xx', 'POST /fees/mobile-money', {
      gates: ['profile', 'jurisdiction:XX'],
    });
    const catalogue = indexCatalogue([pub, foreign]);
    const admitted = new Set([pub.catalogue_operation_id]);
    expect(supportedOperationList([pub, foreign], admitted)).not.toContain(
      foreign.catalogue_operation_id,
    );
    expect(
      gateOperation({ binding: foreign.binding, catalogue, admitted }).allow,
    ).toBe(false);
  });

  it('BP-BLUEPRINT-0386-R01-AC-001: metadata removal or profile revocation during an initiated payment: new effects denied, reconciliation allowed', () => {
    const pay = entry('fees.payment.start', 'POST /fees/pay', {
      effect_time_revalidation: ['PROFILE', 'PROVIDER_GATE'],
    });
    const facts = {
      entitlement_valid: true,
      relationship_valid: true,
      profile_valid: false,
      provider_gate_open: true,
      effect_initiated: true,
    };
    expect(revalidateAtEffectTime(pay, facts).decision).toBe(
      'DENY_BEFORE_EFFECT',
    );
    const reconcile = {
      ...rec,
      effect_time_revalidation: ['PROFILE'] as const,
    };
    expect(
      revalidateAtEffectTime(reconcile as CatalogueEntry, facts).decision,
    ).toBe('RECONCILE_ONLY');
    const catalogue = indexCatalogue([{ ...pay, purpose: '' }]);
    expect(
      gateOperation({
        binding: pay.binding,
        catalogue,
        admitted: new Set([pay.catalogue_operation_id]),
      }).allow,
    ).toBe(false);
  });
});
