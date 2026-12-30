import {
  bindVisitorIdentity,
  capabilityPermitsRecord,
  containsCompletionClaim,
  evaluateIncidentEvidenceAccess,
  evaluateRoundCompletion,
  evaluateWorkOrderClose,
  findForbiddenIncidentInference,
  incidentRecordExternalEffects,
  parseRoundCompletionRule,
  parseVisitorEntryProcedure,
  projectRoundObservation,
  securityOutagePresentation,
  SECURITY_OPS_COPY,
  STRICT_ROUND_RULE,
  VISITOR_ENTRY_SEMANTICS,
  VISITOR_ENTRY_SIDE_EFFECTS,
  visitorEntryState,
  workOrderAccessFromSecurityReport,
  workOrderSiteSafety,
} from './graph-security-operations-policy-helper';

const t = (iso: string) => new Date(iso);

describe('BPA-SECURITY-OPERATIONS D2 policy helper', () => {
  it('BPA-SECURITY-OPERATIONS D2 BP-FACILITY-WORK-ORDER-AC-001: security report cannot authorize maintenance access; closure needs evidence', () => {
    expect(workOrderAccessFromSecurityReport()).toEqual({
      access: 'none',
      assignment: null,
      approval: null,
    });
    expect(
      capabilityPermitsRecord(['security.incident.record'], 'work_order'),
    ).toBe(false);
    expect(evaluateWorkOrderClose(['photo'], [])).toEqual({
      ok: false,
      refusal: 'evidence_required',
      missing: ['photo'],
    });
    expect(
      evaluateWorkOrderClose(
        ['photo'],
        [{ kind: 'photo', reference: 'ref-1' }],
      ),
    ).toEqual({ ok: true });
    expect(
      evaluateWorkOrderClose(null, [{ kind: 'photo', reference: 'r' }]),
    ).toEqual({
      ok: false,
      refusal: 'type_unconfigured',
    });
    expect(workOrderSiteSafety(null)).toBe('not_decided');
    expect(workOrderSiteSafety({ decision: 'site_safe' })).toBe('decided_safe');
  });

  it('BPA-SECURITY-OPERATIONS D2 BP-SECURITY-INCIDENT-AC-001: category or history cannot infer dangerousness; evidence follows current actors', () => {
    expect(
      findForbiddenIncidentInference({
        incident_type: 'weapon',
        risk_score: 9,
      }),
    ).toEqual(['risk_score']);
    expect(
      findForbiddenIncidentInference({
        incident_type: 'weapon',
        severity: 'high',
      }),
    ).toEqual([]);
    expect(incidentRecordExternalEffects()).toEqual([]);
    const actors = [
      {
        principalId: 'former',
        role: 'handler' as const,
        effectiveFrom: t('2026-01-01'),
        effectiveTo: t('2026-02-01'),
      },
      {
        principalId: 'current',
        role: 'handler' as const,
        effectiveFrom: t('2026-02-01'),
        effectiveTo: null,
      },
    ];
    const base = {
      principalInIncidentSchool: true,
      actors,
      now: t('2026-03-01'),
      retentionExpiresAt: t('2027-01-01'),
      legalHold: false,
    };
    expect(
      evaluateIncidentEvidenceAccess({ ...base, principalId: 'current' }),
    ).toEqual({ allowed: true, role: 'handler' });
    expect(
      evaluateIncidentEvidenceAccess({ ...base, principalId: 'former' }),
    ).toEqual({ allowed: false, reason: 'actor_ended' });
    expect(
      evaluateIncidentEvidenceAccess({
        ...base,
        principalId: 'current',
        now: t('2027-02-01'),
      }),
    ).toEqual({ allowed: false, reason: 'retention_expired' });
    expect(
      evaluateIncidentEvidenceAccess({
        ...base,
        principalId: 'current',
        now: t('2027-02-01'),
        legalHold: true,
      }),
    ).toEqual({ allowed: true, role: 'handler' });
  });

  it('BPA-SECURITY-OPERATIONS D2 BP-SECURITY-OPERATION-PRIVACY-AC-001: round capability reads no visitor or incident data; outage shows manual procedure', () => {
    const roundOnly = ['security.round.record'];
    expect(capabilityPermitsRecord(roundOnly, 'round')).toBe(true);
    expect(capabilityPermitsRecord(roundOnly, 'visitor')).toBe(false);
    expect(capabilityPermitsRecord(roundOnly, 'incident')).toBe(false);
    expect(capabilityPermitsRecord(['admin', 'security', '*'], 'visitor')).toBe(
      false,
    );
    const outage = securityOutagePresentation({
      connectivity: false,
      backendReachable: true,
    });
    expect(outage).toEqual({
      mode: 'manual_procedure',
      text: SECURITY_OPS_COPY.manualProcedure,
      completionClaimsAllowed: false,
    });
    expect(
      securityOutagePresentation({
        connectivity: true,
        backendReachable: false,
      }).mode,
    ).toBe('manual_procedure');
    expect(
      securityOutagePresentation({ connectivity: true, backendReachable: true })
        .completionClaimsAllowed,
    ).toBe(false);
    for (const copy of Object.values(SECURITY_OPS_COPY)) {
      expect(containsCompletionClaim(copy)).toBe(false);
    }
    expect(containsCompletionClaim('All clear')).toBe(true);
    expect(containsCompletionClaim('Evacuation complete')).toBe(true);
  });

  it('BPA-SECURITY-OPERATIONS D2 BP-SECURITY-ROUND-AC-001: missing GPS, network or late sync cannot fabricate a completed round', () => {
    const rule = parseRoundCompletionRule({
      requireLocationFix: true,
      requireCaptureInWindow: true,
      allowLate: false,
    });
    const windowStart = t('2026-05-01T20:00:00Z');
    const windowEnd = t('2026-05-01T22:00:00Z');
    const cp = ['Gate A', 'Gate B', 'Gate C'];
    const offline = cp.map((checkpoint) => ({
      checkpoint,
      capturedAt: t('2026-05-01T21:00:00Z'),
      locationPresent: false,
      late: true,
    }));
    const flagged = evaluateRoundCompletion({
      requiredCheckpoints: cp,
      windowStart,
      windowEnd,
      rule,
      observations: [...offline, offline[0]],
    });
    expect(flagged.state).not.toBe('completed');
    expect(flagged.observed).toBe(3);
    const missingThird = evaluateRoundCompletion({
      requiredCheckpoints: cp,
      windowStart,
      windowEnd,
      rule,
      observations: offline.slice(0, 2),
    });
    expect(missingThird.state).toBe('incomplete');
    expect(missingThird.progressText).toBe('2 of 3 checkpoints observed');
    const control = cp.map((checkpoint) => ({
      checkpoint,
      capturedAt: t('2026-05-01T21:00:00Z'),
      locationPresent: true,
      late: false,
    }));
    expect(
      evaluateRoundCompletion({
        requiredCheckpoints: cp,
        windowStart,
        windowEnd,
        rule,
        observations: control,
      }).state,
    ).toBe('completed');
    expect(
      evaluateRoundCompletion({
        requiredCheckpoints: [],
        windowStart,
        windowEnd,
        rule,
        observations: control,
      }).state,
    ).toBe('incomplete');
    expect(parseRoundCompletionRule('garbage')).toEqual(STRICT_ROUND_RULE);
    const projected = projectRoundObservation({
      id: 'o',
      round_id: 'r',
      checkpoint: 'Gate A',
      captured_at: windowStart,
      synced_at: windowEnd,
      location_present: false,
      late: true,
      status: 'clear',
      officer_id: 'x',
      learner: 'y',
    } as never);
    expect(Object.keys(projected).sort()).toEqual([
      'captured_at',
      'checkpoint',
      'id',
      'late',
      'location_present',
      'round_id',
      'status',
      'synced_at',
    ]);
  });

  it('BPA-SECURITY-OPERATIONS D2 BP-SECURITY-VISITOR-ENTRY-AC-001: visitor registration grants no access; expiry, departure and corrections keep minimum history', () => {
    expect(
      Object.values(VISITOR_ENTRY_SIDE_EFFECTS).every((v) => v === false),
    ).toBe(true);
    expect(VISITOR_ENTRY_SEMANTICS).toEqual({
      staff_performed_procedure: true,
      cleared: false,
    });
    const procedure = parseVisitorEntryProcedure({
      version: 1,
      required_fields: [],
      retention_class: 'visitor_12m',
      day_boundary_minutes: 0,
    });
    expect(procedure).not.toBeNull();
    expect(bindVisitorIdentity({ phone: '0700' }, procedure!)).toEqual({
      ok: false,
      refusal: 'field_not_permitted',
      fields: ['phone'],
    });
    expect(bindVisitorIdentity({}, procedure!)).toEqual({
      ok: true,
      fields: {},
    });
    expect(
      parseVisitorEntryProcedure({
        version: 1,
        required_fields: ['blood_type'],
        retention_class: 'x',
        day_boundary_minutes: 0,
      }),
    ).toBeNull();
    const entry = {
      exited_at: null,
      expired_at: null,
      expires_at: t('2026-05-02T00:00:00Z'),
    };
    expect(visitorEntryState(entry, t('2026-05-02T01:00:00Z'))).toBe(
      'expired_not_confirmed_departed',
    );
    expect(
      visitorEntryState(
        { ...entry, exited_at: t('2026-05-01T12:00:00Z') },
        t('2026-05-02T01:00:00Z'),
      ),
    ).toBe('departed');
  });
});
