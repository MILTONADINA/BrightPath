import type { ReplayView } from './idempotency.interceptor';

const holds = jest.fn();
jest.mock('../../auth/role-grants/school-capability-holding.helper', () => ({
  ...jest.requireActual<object>(
    '../../auth/role-grants/school-capability-holding.helper',
  ),
  holdsCapability: (...args: unknown[]): unknown => holds(...args),
}));
jest.mock('../../tertiary/tertiary-authority.helper', () => ({
  requireTertiaryDuty: () => Promise.resolve(),
}));
jest.mock('../../tertiary/tertiary-scope.helper', () => ({
  tertiaryActor: () => ({ tenantId: 'tenant' }),
  resolveTertiaryCtx: () => Promise.resolve({ actorId: 'actor' }),
  scopeWhere: () => ({}),
}));
const loadCase = jest.fn();
jest.mock('../../tertiary/tertiary-case.helper', () => ({
  loadCase: (...args: unknown[]): unknown => loadCase(...args),
}));
jest.mock('../../tertiary/applicant-identity.helper', () => ({
  requireOtherApplicant: () => Promise.resolve(),
}));

import { employmentReplayView } from '../../staff/employment-write-fence.helper';
import { replayDuty } from '../../tertiary/tertiary-replay.helper';

const REPLAY_VIEW = 'idempotency:replay-view';
const context = {
  switchToHttp: () => ({ getRequest: () => ({ body: {} }) }),
} as never;
const db = {
  $transaction: (run: (tx: object) => unknown) => run({}),
} as never;

/** The application stores the envelope, so a view must find its ids inside it. */
describe('a repeated request is answered from the stored envelope', () => {
  it('employment records: the person is asked for again at the school of the stored record', async () => {
    holds.mockResolvedValue(true);
    const view = employmentReplayView(() => 'hr.linkage.verify' as never);
    const record = { organization_id: 'school', acted_by: 'person' };
    const stored = { success: true, data: record };
    await expect(view(db, 'tenant', stored, context)).resolves.toBe(stored);
    expect(holds).toHaveBeenCalledWith(
      'tenant',
      'school',
      'hr.linkage.verify',
      'person',
      expect.any(Date),
      db,
    );
    holds.mockResolvedValue(false);
    await expect(view(db, 'tenant', stored, context)).rejects.toThrow();
  });

  it('tertiary admission: the stored case is loaded again', async () => {
    class Routes {
      review(): void {}
    }
    const descriptor = Object.getOwnPropertyDescriptor(
      Routes.prototype,
      'review',
    )!;
    replayDuty('tertiary.application.review')(
      Routes.prototype,
      'review',
      descriptor,
    );
    const view = Reflect.getMetadata(
      REPLAY_VIEW,
      descriptor.value as object,
    ) as ReplayView;
    const stored = { success: true, data: { case_id: 'case-1' } };
    await expect(view(db, 'tenant', stored, context)).resolves.toBe(stored);
    expect(loadCase).toHaveBeenCalledWith({}, { actorId: 'actor' }, 'case-1');
    const empty = { success: true, data: {} };
    await expect(view(db, 'tenant', empty, context)).rejects.toThrow();
  });
});
