/**
 * FR-010 / US-74.3: the process-wide view of this environment's diagnostics
 * profile and kill switch, read by the Sentry gate on EVERY event. It starts
 * empty (no profile = no transmission) and is filled only from the stored
 * `diagnostics_profiles` row, so engaging the stored kill switch stops
 * transmission without a redeploy. A DSN is never authority to transmit.
 */
import {
  DiagnosticsGate,
  DiagnosticsProfile,
} from '../graph-provider-data-exchange-diagnostics-helper';

export const diagnosticsEnvironment = (): string =>
  process.env.NODE_ENV ?? 'development';

class DiagnosticsProfileStore {
  private profile: DiagnosticsProfile | null = null;
  private killSwitch = false;

  set(profile: DiagnosticsProfile | null): void {
    this.profile = profile;
    this.killSwitch = profile?.killSwitch ?? false;
  }

  /** Engages locally at once; the stored flag is the durable source. */
  engageKillSwitch(): void {
    this.killSwitch = true;
  }

  /** Fail closed: any read failure clears the profile. */
  clear(): void {
    this.profile = null;
  }

  gate(environment = diagnosticsEnvironment()): DiagnosticsGate {
    return new DiagnosticsGate(
      environment,
      () => this.profile,
      () => this.killSwitch,
    );
  }
}

export const diagnosticsProfileStore = new DiagnosticsProfileStore();
