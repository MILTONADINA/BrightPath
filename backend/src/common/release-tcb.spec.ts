import {
  BootPolicy,
  TCB_COMPONENTS,
  TCB_FAULTS,
  TcbComponent,
  TcbFault,
  TcbObservation,
  availableControlActions,
  contentAddress,
  decideActivation,
  establishTcb,
} from './release-tcb.helper';

const digests = Object.fromEntries(
  TCB_COMPONENTS.map((c) => [c, contentAddress(`component:${c}`)]),
) as Record<TcbComponent, string>;
const DISABLE = contentAddress('local-disable-policy');

const policy: BootPolicy = {
  root_id: 'test-root',
  source: 'APPROVED_ROOT',
  component_digests: digests,
  local_disable_policy_digest: DISABLE,
  max_clock_skew_ms: 30_000,
};

function healthy(): TcbObservation {
  return {
    components: TCB_COMPONENTS.map((c) => ({
      component: c,
      digest: digests[c],
      reachable: true,
      permitted: true,
      response_received: true,
    })),
    clock_skew_ms: 10,
    local_disable_policy_digest: DISABLE,
  };
}

function inject(component: TcbComponent, fault: TcbFault): TcbObservation {
  const o = healthy();
  if (fault === 'CLOCK_SKEWED')
    return {
      ...o,
      clock_skew_ms: component === 'CLOCK_SOURCE' ? null : 120_000,
    };
  return {
    ...o,
    components: o.components.flatMap((c) => {
      if (c.component !== component) return [c];
      if (fault === 'REMOVED') return [];
      if (fault === 'CORRUPTED')
        return [{ ...c, digest: contentAddress('tampered') }];
      if (fault === 'DENIED') return [{ ...c, permitted: false }];
      return [{ ...c, response_received: false }];
    }),
  };
}

describe('FR-011 content-addressed TCB admitted by an independent boot policy', () => {
  it('FR-011 a healthy TCB establishes from the approved root', () => {
    const state = establishTcb(policy, healthy());
    expect(state).toMatchObject({
      established: true,
      product_operations_available: true,
      disable_path_available: true,
      faults: [],
    });
  });

  it('FR-011 the content address is a deterministic sha256', () => {
    expect(contentAddress('x')).toBe(contentAddress('x'));
    expect(contentAddress('x')).toMatch(/^sha256:[0-9a-f]{64}$/);
    expect(contentAddress('x')).not.toBe(contentAddress('y'));
  });

  it('FR-011 a boot policy sourced from the manifest or environment is circular trust', () => {
    for (const source of ['MANIFEST', 'ENVIRONMENT'] as const) {
      const state = establishTcb({ ...policy, source }, healthy());
      expect(state).toMatchObject({
        established: false,
        policy_refusal: 'CIRCULAR_TRUST',
        product_operations_available: false,
      });
    }
  });

  it('FR-011 a policy missing a component digest is incomplete', () => {
    const partial = {
      ...policy,
      component_digests: { ...digests, OPERATION_GATE: '' },
    };
    expect(establishTcb(partial, healthy()).policy_refusal).toBe(
      'POLICY_INCOMPLETE',
    );
  });
});

describe('FR-013 activation fails closed on dependency faults', () => {
  const tcb = establishTcb(policy, healthy());
  const facts = {
    tcb,
    key_registry_available: true,
    all_keys_known: true,
    valid_signatures: 1,
    quorum: 1,
    presented_generation: 3,
    current_generation: 2,
    state_store_consistent: true,
    audit_receipt_available: true,
  };

  it('FR-013 a healthy activation is allowed', () => {
    expect(decideActivation(facts)).toEqual({ allow: true, denials: [] });
  });

  it.each([
    [{ key_registry_available: false }, 'KEY_REGISTRY_UNAVAILABLE'],
    [{ all_keys_known: false }, 'UNKNOWN_KEY'],
    [{ valid_signatures: 1, quorum: 2 }, 'INSUFFICIENT_QUORUM'],
    [{ presented_generation: 2 }, 'OLDER_GENERATION'],
    [{ presented_generation: 1 }, 'OLDER_GENERATION'],
    [{ current_generation: null }, 'STATE_STORE_INCONSISTENT'],
    [{ state_store_consistent: false }, 'STATE_STORE_INCONSISTENT'],
    [{ audit_receipt_available: false }, 'AUDIT_RECEIPT_UNAVAILABLE'],
  ] as const)('FR-013 %o denies with %s', (over, denial) => {
    const verdict = decideActivation({ ...facts, ...over });
    expect(verdict.allow).toBe(false);
    expect(verdict.denials).toContain(denial);
  });

  it('FR-013 a skewed clock fails activation but keeps disable and reconciliation', () => {
    const skewed = establishTcb(policy, {
      ...healthy(),
      clock_skew_ms: 3_600_000,
    });
    expect(decideActivation({ ...facts, tcb: skewed }).denials).toContain(
      'TCB_NOT_ESTABLISHED',
    );
    expect(availableControlActions(skewed)).toEqual({
      activate: false,
      admit: false,
      rollback: false,
      emergency_disable: true,
      reconcile_initiated: true,
    });
  });
});

describe('US-39.4 a minimal trusted bootstrap survives its dependencies failing', () => {
  const matrix = TCB_COMPONENTS.flatMap((c) =>
    TCB_FAULTS.map((f) => [c, f] as const),
  );

  it.each(matrix)(
    'US-39.4 %s %s exposes no product operation and keeps the disable path',
    (component, fault) => {
      const state = establishTcb(policy, inject(component, fault));
      expect(state.established).toBe(false);
      expect(state.product_operations_available).toBe(false);
      expect(state.disable_path_available).toBe(true);
      expect(state.reconciliation_available).toBe(true);
      expect(state.faults.length).toBeGreaterThan(0);
    },
  );

  it('US-39.4 the fault matrix covers 8 components x 5 faults', () => {
    expect(matrix).toHaveLength(40);
  });

  it('US-39.4 the key registry loads with no business profile and an unknown key denies', () => {
    const tcb = establishTcb(policy, healthy());
    expect(tcb.established).toBe(true);
    const verdict = decideActivation({
      tcb,
      key_registry_available: true,
      all_keys_known: false,
      valid_signatures: 0,
      quorum: 1,
      presented_generation: 1,
      current_generation: 0,
      state_store_consistent: true,
      audit_receipt_available: true,
    });
    expect(verdict.denials).toEqual(['UNKNOWN_KEY', 'INSUFFICIENT_QUORUM']);
  });

  it('US-39.4 a tampered local disable policy is detected, not trusted', () => {
    const state = establishTcb(policy, {
      ...healthy(),
      local_disable_policy_digest: contentAddress('evil'),
    });
    expect(state.disable_path_available).toBe(false);
  });
});

describe('BPA-TYPED-OFFLINE D3', () => {
  it('BP-RELEASE-AC-007: trusted base establishes from the root; corrupted dependencies expose nothing', () => {
    expect(establishTcb(policy, healthy()).established).toBe(true);
    for (const component of TCB_COMPONENTS) {
      for (const fault of TCB_FAULTS) {
        const state = establishTcb(policy, inject(component, fault));
        expect(state.product_operations_available).toBe(false);
        expect(availableControlActions(state)).toMatchObject({
          activate: false,
          emergency_disable: true,
          reconcile_initiated: true,
        });
      }
    }
  });

  it('BP-BLUEPRINT-0020-R03-AC-001: deleted catalogue mapping rejects admission (TCB)', () => {
    const missingGate = { ...digests } as Record<string, string>;
    delete missingGate.OPERATION_GATE;
    expect(
      establishTcb(
        { ...policy, component_digests: missingGate as typeof digests },
        healthy(),
      ),
    ).toMatchObject({
      established: false,
      policy_refusal: 'POLICY_INCOMPLETE',
      product_operations_available: false,
    });
    expect(
      establishTcb({ ...policy, source: 'MANIFEST' }, healthy()).policy_refusal,
    ).toBe('CIRCULAR_TRUST');
  });

  it('BP-BLUEPRINT-0384-R01-AC-001: bootstrap loads the key registry without a business profile; unknown key or old generation denies', () => {
    const tcb = establishTcb(policy, healthy());
    const base = {
      tcb,
      key_registry_available: true,
      all_keys_known: true,
      valid_signatures: 1,
      quorum: 1,
      presented_generation: 4,
      current_generation: 3,
      state_store_consistent: true,
      audit_receipt_available: true,
    };
    expect(decideActivation(base).allow).toBe(true);
    expect(
      decideActivation({ ...base, all_keys_known: false }).denials,
    ).toContain('UNKNOWN_KEY');
    expect(decideActivation({ ...base, quorum: 2 }).denials).toContain(
      'INSUFFICIENT_QUORUM',
    );
    expect(
      decideActivation({ ...base, presented_generation: 2 }).denials,
    ).toContain('OLDER_GENERATION');
  });
});
