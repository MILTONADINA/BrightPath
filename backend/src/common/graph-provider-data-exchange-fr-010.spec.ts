import {
  DIAGNOSTICS_ADMISSION_ITEMS,
  DISABLED_DIAGNOSTICS_PROFILE,
  DiagnosticsGate,
  DiagnosticsProfile,
} from './graph-provider-data-exchange-diagnostics-helper';

const approved = (): DiagnosticsProfile => ({
  ...DISABLED_DIAGNOSTICS_PROFILE('production'),
  provider: 'sentry',
  enabled: true,
  sampling: 1,
  approvedBy: 'op',
  admission: Object.fromEntries(
    DIAGNOSTICS_ADMISSION_ITEMS.map((k) => [k, 'ev']),
  ),
});

describe('BP-CRASH-DIAGNOSTICS-001 FR-010 disabled profile sends nothing; kill switch stops without redeploy', () => {
  it('drops every event when the profile disables diagnostics', () => {
    const gate = new DiagnosticsGate('production', () =>
      DISABLED_DIAGNOSTICS_PROFILE('production'),
    );
    expect(gate.filter({ msg: 'boom' })).toBeNull();
  });

  it('passes events under an approved profile', () => {
    const gate = new DiagnosticsGate('production', approved);
    expect(gate.filter({ msg: 'boom' })).toEqual({ msg: 'boom' });
  });

  it('stops transmission the moment the switch engages, in the same process', () => {
    let killed = false;
    const gate = new DiagnosticsGate('production', approved, () => killed);
    expect(gate.filter('a')).toBe('a');
    killed = true;
    expect(gate.filter('b')).toBeNull();
    expect(gate.decide()).toEqual({ transmit: false, reason: 'kill_switch' });
    killed = false;
    expect(gate.filter('c')).toBe('c');
  });

  it('fails closed when the profile or switch reader throws', () => {
    const bad = new DiagnosticsGate('production', () => {
      throw new Error('db down');
    });
    const badKill = new DiagnosticsGate('production', approved, () => {
      throw new Error('flag store down');
    });
    expect(bad.filter('x')).toBeNull();
    expect(badKill.filter('x')).toBeNull();
  });

  it('honours the kill switch even for an otherwise approved profile', () => {
    const p = { ...approved(), killSwitch: true };
    expect(new DiagnosticsGate('production', () => p).filter('x')).toBeNull();
  });
});
