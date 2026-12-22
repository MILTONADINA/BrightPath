import type { TrialClock, TrialScope } from './trial-lifecycle.port';
import type { TrialAccess } from './trial-lifecycle-state.helper';
import { requireTrialWrite } from './trial-lifecycle-state.helper';

export interface TrialAccessSource {
  read(scope: TrialScope): Promise<{ access: Readonly<TrialAccess> }>;
}
/** Integration adapter for BOTH the per-request snapshot and write guard. A
 * request never chooses a scope: its authenticated resolver supplies it here.
 * Deliberately no cross-request cache, including negative entries, so a verified
 * payment is visible on the very next request without cache invalidation. */
export class TrialLifecycleAccess {
  private readonly requests = new WeakMap<
    object,
    { scope: TrialScope; value: Promise<Readonly<TrialAccess>> }
  >();
  constructor(
    private readonly source: TrialAccessSource,
    private readonly clock: TrialClock,
  ) {}
  forRequest(
    request: object,
    scope: TrialScope,
  ): Promise<Readonly<TrialAccess>> {
    const held = this.requests.get(request);
    if (held) {
      if (
        held.scope.tenantId !== scope.tenantId ||
        held.scope.schoolId !== scope.schoolId
      )
        throw new Error('TRIAL_SCOPE_UNAVAILABLE');
      return held.value;
    }
    const value = this.source
      .read(scope)
      .then(({ access }) => Object.freeze({ ...access }));
    this.requests.set(request, { scope: { ...scope }, value });
    return value;
  }
  async requireWrite(request: object, scope: TrialScope): Promise<void> {
    const access = await this.forRequest(request, scope);
    requireTrialWrite(access, this.clock.now());
  }
}
